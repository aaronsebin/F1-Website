
import requests

url = "https://api.openf1.org/v1/sessions"

params = {
    "year": 2026
}

try:
    response = requests.get(url, params=params, timeout=20)

    print("Status Code:", response.status_code)

    response.raise_for_status()

    sessions = response.json()

    print("Connection successful!")
    print("Number of sessions:", len(sessions))

    if sessions:
        print("\nFirst session:")
        print(sessions[0])

except requests.exceptions.SSLError as error:
    print("SSL certificate error:", error)

except requests.exceptions.ConnectionError as error:
    print("Connection error:", error)

except requests.exceptions.RequestException as error:
    print("API request failed:", error)
