"""Open-Meteo weather integration and fixed deterministic spray rules."""

import httpx
from app.config import settings


def evaluate_spray_rules(rain_prob_24h: float, wind_speed_kmh: float, lang: str = "en") -> dict:
    """Apply fixed expert-set spray rules (no AI involved)."""
    wait = rain_prob_24h >= settings.rain_wait_probability or wind_speed_kmh > settings.max_spray_wind_kmh
    if lang == "ml":
        if rain_prob_24h >= settings.rain_wait_probability:
            msg = f"നിങ്ങളുടെ പ്രദേശത്ത് മഴയ്ക്ക് സാധ്യതയുണ്ട് ({int(rain_prob_24h)}%). മരുന്ന് തളിക്കുന്നതിന് മുമ്പ് കാത്തിരിക്കുക."
        elif wind_speed_kmh > settings.max_spray_wind_kmh:
            msg = f"കാറ്റിന്റെ വേഗത കൂടുതലാണ് ({wind_speed_kmh:.0f} km/h). മരുന്ന് തളിക്കാൻ കാത്തിരിക്കുക."
        else:
            msg = "കാലാവസ്ഥ അനുകൂലമാണ്. ആവശ്യമെങ്കിൽ കൃഷിഭവൻ നിർദ്ദേശപ്രകാരം തളിക്കാം."
    else:
        if rain_prob_24h >= settings.rain_wait_probability:
            msg = f"Rain is expected in your area ({int(rain_prob_24h)}% chance). Wait before you spray."
        elif wind_speed_kmh > settings.max_spray_wind_kmh:
            msg = f"Wind is strong ({wind_speed_kmh:.0f} km/h). Wait before you spray."
        else:
            msg = "Weather looks clear for spraying today."
    return {"should_wait": wait, "rain_prob_24h": rain_prob_24h, "wind_speed_kmh": wind_speed_kmh, "advice": msg}


def _weather_unknown(lang: str) -> dict:
    """Used when the forecast is missing, so that nobody is told the weather is clear."""
    return {
        "should_wait": True,
        "advice": (
            "കാലാവസ്ഥാ വിവരം ഇപ്പോൾ ലഭ്യമല്ല. തളിക്കുന്നതിന് മുമ്പ് കാലാവസ്ഥ പരിശോധിക്കുക."
            if lang == "ml"
            else "The weather forecast is not available. Check the weather before you spray."
        ),
        "monthly_summary": "",
    }


async def fetch_weather_advice(lat: float, lon: float, lang: str = "en") -> dict:
    """Fetch 24h + 16-day forecast + past-14-day rainfall (30-day window) from Open-Meteo."""
    url = (
        f"https://api.open-meteo.com/v1/forecast?"
        f"latitude={lat}&longitude={lon}"
        f"&hourly=precipitation_probability,wind_speed_10m"
        f"&daily=precipitation_sum,temperature_2m_max,wind_speed_10m_max"
        f"&past_days=14&forecast_days=16&timezone=auto"
    )
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(url)
            resp.raise_for_status()
            data = resp.json()
            hourly = data.get("hourly", {})
            # hourly starts 14 days ago; pick next 24 hours from index 14*24=336 if available
            start_idx = 14 * 24
            # A missing or empty value raises here, and the forecast then counts as unknown
            max_rain = float(max(hourly["precipitation_probability"][start_idx : start_idx + 24]))
            max_wind = float(max(hourly["wind_speed_10m"][start_idx : start_idx + 24]))
            advice = evaluate_spray_rules(max_rain, max_wind, lang=lang)

            daily = data.get("daily", {})
            precip_list = [float(x or 0.0) for x in (daily.get("precipitation_sum") or [])]
            temp_list = [float(x or 0.0) for x in (daily.get("temperature_2m_max") or [])]
            # Split into past 14 days and upcoming 16 days
            past_rain = round(sum(precip_list[:14]), 1)
            next_rain = round(sum(precip_list[14:]), 1)
            rainy_days_ahead = sum(1 for p in precip_list[14:] if p >= 2.0)
            avg_max_temp = round(sum(temp_list[14:]) / max(len(temp_list[14:]), 1), 1) if temp_list[14:] else 31.0

            advice["monthly_summary"] = (
                f"30-day rainfall window: {past_rain} mm past 14 days, {next_rain} mm expected over next 16 days "
                f"({rainy_days_ahead} rainy days, avg high {avg_max_temp}°C)."
            )
            advice["rainy_days_ahead"] = rainy_days_ahead
            advice["next_rain_mm"] = next_rain
            advice["avg_max_temp"] = avg_max_temp
            return advice
    except Exception:
        return _weather_unknown(lang)


def build_crop_weather_precautions(crop: str, weather: dict, lang: str = "en") -> str:
    """Generate crop-specific precautions based on the 30-day weather outlook."""
    if "next_rain_mm" not in weather:
        return ""
    rainy_days = weather.get("rainy_days_ahead", 0)
    next_rain = weather.get("next_rain_mm", 0.0)
    temp = weather.get("avg_max_temp", 31.0)
    crop_name = crop or "crop"

    if lang == "ml":
        if next_rain >= 40 or rainy_days >= 5:
            return (
                f"{crop_name} വിളയ്ക്ക് അടുത്ത ദിവസങ്ങളിൽ മഴ കൂടുതലാണ് ({next_rain} mm). "
                "തോട്ടത്തിൽ വെള്ളം കെട്ടിനിൽക്കാതെ നീർവാർച്ച ഉറപ്പാക്കുക, കുമിൾരോഗങ്ങൾ തടയാൻ മഴയില്ലാത്ത സമയത്ത് മാത്രം മരുന്ന് തളിക്കുക."
            )
        if temp >= 34:
            return (
                f"{crop_name} വിളയ്ക്ക് ചൂട് കൂടുതലാണ് ({temp}°C). "
                "രാവിലെയോ വൈകുന്നേരമോ നനയ്ക്കുക, തടത്തിൽ പുതയിടുക."
            )
        return f"{crop_name} വിളയ്ക്ക് കാലാവസ്ഥ പൊതുവേ അനുകൂലമാണ്. പതിവ് നിരീക്ഷണവും കൃത്യമായ നനയും തുടരുക."

    if next_rain >= 40 or rainy_days >= 5:
        return (
            f"For {crop_name}: Heavy/frequent rain ahead ({next_rain} mm across {rainy_days} days). "
            "Clear drainage channels to prevent root rot/fungal spread, stake tall plants against wind, and spray only during dry morning windows."
        )
    if temp >= 34:
        return (
            f"For {crop_name}: High daytime heat expected ({temp}°C). "
            "Irrigate early morning or evening, apply organic mulch around roots, and avoid spraying during midday heat."
        )
    return (
        f"For {crop_name}: Mild 30-day conditions ahead ({next_rain} mm rain, avg high {temp}°C). "
        "Maintain regular field drainage, inspect leaves after light showers, and keep balanced moisture."
    )
