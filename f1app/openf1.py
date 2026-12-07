
import requests

from django.core.cache import cache


BASE_URL = "https://api.openf1.org/v1"


def openf1_get(endpoint, params=None):
    """
    Fetch data from OpenF1 and cache successful responses.
    """

    params = params or {}

    cache_key = f"openf1_{endpoint}_{sorted(params.items())}"

    cached_data = cache.get(cache_key)

    if cached_data is not None:
        return cached_data

    url = f"{BASE_URL}/{endpoint}"

    response = requests.get(
        url,
        params=params,
        timeout=25
    )

    response.raise_for_status()

    data = response.json()

    cache.set(cache_key, data, 600)

    return data
