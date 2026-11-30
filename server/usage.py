"""Google Cloud usage for the Settings page, read from Cloud Monitoring (no console needed).

What Google exposes by API: per-model Gemini token counts, API request counts, Cloud Run usage.
What it does NOT expose: the invoice total or the remaining promotional credit. So cost here is an
ESTIMATE (tokens x list price below), shown against the budget cap you configured in Billing.
Edit PRICES if Google's list prices change.
"""
from __future__ import annotations

import datetime as dt
import json
import os
import time
import urllib.parse
import urllib.request
from typing import Any

import google.auth
import google.auth.transport.requests as gtr

PROJECT = os.environ.get("GOOGLE_CLOUD_PROJECT", "supernova-516007")
BUDGET_INR = float(os.environ.get("REMI_BUDGET_INR", "9000"))  # the monthly Vertex AI budget cap set in Billing
INR_PER_USD = float(os.environ.get("REMI_INR_PER_USD", "88"))
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))

# US$ per 1M tokens (list-price estimates). Live and TTS are mostly audio tokens.
PRICES = {
    "live": (3.00, 12.00),
    "tts": (0.50, 10.00),
    "flash": (0.30, 2.50),
    "other": (1.00, 5.00),
}
RUN_USD_PER_INSTANCE_SECOND = 0.0000200  # 1 vCPU + 1 GiB, before the Cloud Run free tier


def _family(model: str) -> str:
    m = (model or "").lower()
    if "live" in m:
        return "live"
    if "tts" in m:
        return "tts"
    if "flash" in m or "pro" in m:
        return "flash"
    return "other"


_creds = None


def _token() -> str:
    global _creds
    if _creds is None:
        _creds, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/monitoring.read"])
    if not _creds.valid:
        _creds.refresh(gtr.Request())
    return _creds.token


def _series(metric_filter: str, start: dt.datetime, end: dt.datetime, period_s: int, group_by: list[str], aligner: str = "ALIGN_SUM") -> list[dict]:
    q = {
        "filter": metric_filter,
        "interval.startTime": start.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "interval.endTime": end.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "aggregation.alignmentPeriod": f"{period_s}s",
        "aggregation.perSeriesAligner": aligner,
        "aggregation.crossSeriesReducer": "REDUCE_SUM",
    }
    url = f"https://monitoring.googleapis.com/v3/projects/{PROJECT}/timeSeries?" + urllib.parse.urlencode(q)
    for g in group_by:
        url += "&aggregation.groupByFields=" + urllib.parse.quote(g)
    out, page = [], ""
    while True:
        req = urllib.request.Request(url + (f"&pageToken={page}" if page else ""), headers={"Authorization": f"Bearer {_token()}", "x-goog-user-project": PROJECT})
        r = json.load(urllib.request.urlopen(req, timeout=20))
        out += r.get("timeSeries", [])
        page = r.get("nextPageToken", "")
        if not page:
            return out


def _val(p: dict) -> float:
    v = p.get("value", {})
    return float(v.get("int64Value") or v.get("doubleValue") or 0)


def _label(s: dict, key: str) -> str:
    return s.get("metric", {}).get("labels", {}).get(key) or s.get("resource", {}).get("labels", {}).get(key) or ""


def _range(period: str) -> tuple[dt.datetime, dt.datetime, str]:
    now = dt.datetime.now(IST).replace(microsecond=0)
    if period == "today":
        return now.replace(hour=0, minute=0, second=0), now, "Today"
    if period == "7d":
        return now - dt.timedelta(days=7), now, "Last 7 days"
    return now.replace(day=1, hour=0, minute=0, second=0), now, "This month"


_cache: dict[str, tuple[float, dict]] = {}


def usage(period: str = "month") -> dict[str, Any]:
    if period in _cache and time.time() - _cache[period][0] < 120:
        return _cache[period][1]
    start, end, label = _range(period)
    span = max(60, int((end - start).total_seconds()))

    # Gemini tokens by model and direction
    models: dict[str, dict] = {}
    for s in _series('metric.type="aiplatform.googleapis.com/publisher/online_serving/token_count"', start, end, span,
                     ["resource.labels.model_user_id", "metric.labels.type"]):
        m, kind = _label(s, "model_user_id") or "unknown", _label(s, "type")
        d = models.setdefault(m, {"model": m, "family": _family(m), "input": 0, "output": 0})
        d["input" if kind == "input" else "output"] += int(sum(_val(p) for p in s.get("points", [])))
    for d in models.values():
        pin, pout = PRICES[d["family"]]
        d["usd"] = round(d["input"] / 1e6 * pin + d["output"] / 1e6 * pout, 4)
    model_rows = sorted(models.values(), key=lambda d: -d["usd"])

    # Gemini request counts (Live sessions vs text/TTS calls), successful only
    live_sessions = text_calls = errors = 0
    for s in _series('metric.type="serviceruntime.googleapis.com/api/request_count" AND resource.labels.service="aiplatform.googleapis.com"',
                     start, end, span, ["resource.labels.method", "metric.labels.response_code_class"]):
        n = int(sum(_val(p) for p in s.get("points", [])))
        method, cls = _label(s, "method"), _label(s, "response_code_class")
        if cls != "2xx":
            errors += n
        elif "BidiGenerateContent" in method:
            live_sessions += n
        elif "GenerateContent" in method or "Predict" in method:
            text_calls += n

    # Cloud Run
    run_requests = sum(_val(p) for s in _series('metric.type="run.googleapis.com/request_count" AND resource.labels.service_name="remi"', start, end, span, []) for p in s.get("points", []))
    run_seconds = sum(_val(p) for s in _series('metric.type="run.googleapis.com/container/billable_instance_time" AND resource.labels.service_name="remi"', start, end, span, []) for p in s.get("points", []))
    run_usd = round(run_seconds * RUN_USD_PER_INSTANCE_SECOND, 4)

    # Daily estimated Gemini cost for the last 14 days (chart)
    dstart = (dt.datetime.now(IST) - dt.timedelta(days=13)).replace(hour=0, minute=0, second=0, microsecond=0)
    days: dict[str, dict] = {}
    dend = dt.datetime.now(IST).replace(hour=0, minute=0, second=0, microsecond=0) + dt.timedelta(days=1)  # buckets end on IST midnights
    for s in _series('metric.type="aiplatform.googleapis.com/publisher/online_serving/token_count"', dstart, dend, 86400,
                     ["resource.labels.model_user_id", "metric.labels.type"]):
        fam, kind = _family(_label(s, "model_user_id")), _label(s, "type")
        price = PRICES[fam][0 if kind == "input" else 1]
        for p in s.get("points", []):
            day = dt.datetime.fromisoformat(p["interval"]["endTime"].replace("Z", "+00:00")).astimezone(IST) - dt.timedelta(seconds=1)
            k = day.strftime("%Y-%m-%d")
            d = days.setdefault(k, {"date": k, "live": 0.0, "flash": 0.0, "tts": 0.0, "other": 0.0})
            d[fam] += _val(p) / 1e6 * price
    for i in range(14):
        k = (dstart + dt.timedelta(days=i)).strftime("%Y-%m-%d")
        days.setdefault(k, {"date": k, "live": 0.0, "flash": 0.0, "tts": 0.0, "other": 0.0})
    daily = [{**d, **{f: round(d[f], 4) for f in ("live", "flash", "tts", "other")}} for d in sorted(days.values(), key=lambda d: d["date"])]

    gemini_usd = round(sum(d["usd"] for d in model_rows), 4)
    total_usd = round(gemini_usd + run_usd, 4)
    month_usd = total_usd if period == "month" else None
    res = {
        "period": period, "label": label, "start": start.isoformat(), "end": end.isoformat(),
        "totalUsd": total_usd, "totalInr": round(total_usd * INR_PER_USD, 2), "geminiUsd": gemini_usd,
        "tokens": {"input": sum(d["input"] for d in model_rows), "output": sum(d["output"] for d in model_rows)},
        "models": model_rows,
        "requests": {"liveSessions": live_sessions, "textCalls": text_calls, "errors": errors},
        "run": {"requests": int(run_requests), "instanceHours": round(run_seconds / 3600, 2), "usd": run_usd},
        "daily": daily,
        "budget": {"inr": BUDGET_INR, "usd": round(BUDGET_INR / INR_PER_USD, 2), "inrPerUsd": INR_PER_USD,
                   "monthSpendUsd": month_usd},
        "prices": PRICES,
        "generatedAt": dt.datetime.now(IST).isoformat(timespec="seconds"),
        "project": PROJECT,
    }
    _cache[period] = (time.time(), res)
    return res
