from django.shortcuts import render, redirect
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.shortcuts import get_object_or_404
from django.views.decorators.http import require_POST, require_GET
from django.core.paginator import Paginator
from datetime import date, timedelta
from .models import Driver, RaceNote, UserProfile, Race, RaceResult
from .forms import RaceNoteForm, UserProfileForm, UserUpdateForm
from django.db.models import Sum, Count
from django.utils import timezone
from django.http import JsonResponse
from .openf1 import openf1_get
from django.utils.dateparse import parse_datetime

# ============================= HOME =============================

def home(request):

    current_season = timezone.localdate().year

    # Active drivers
    active_drivers = Driver.objects.filter(is_active=True)

    # Current season races
    season_races = Race.objects.filter(season=current_season)

    # Find the next upcoming race
    next_race = (
        season_races
        .filter(
            race_date__gte=timezone.now(),
            status="UPCOMING"
        )
        .order_by("race_date")
        .first()
    )

    # Top five drivers by championship points
    championship_standings = list(
        active_drivers.order_by("-points", "name", "surname")[:5]
    )

    # Calculate performance bar percentages
    highest_points = max(
        (driver.points for driver in championship_standings),
        default=0
    )

    for position, driver in enumerate(championship_standings, start=1):
        driver.position = position

        if highest_points > 0:
            driver.bar_pct = (
                driver.points / highest_points
            ) * 100
        else:
            driver.bar_pct = 0

    # Current championship leader
    driver_spotlight = (
        active_drivers
        .order_by("-points", "name", "surname")
        .first()
    )

    # Latest completed race with recorded results
    latest_race = (
        Race.objects
        .filter(
            season=current_season,
            status="COMPLETED",
            results__isnull=False
        )
        .order_by("-race_date")
        .prefetch_related("results__driver")
        .distinct()
        .first()
    )

    # Get the top three finishers
    if latest_race:
        latest_race.top_results = list(
            latest_race.results
            .select_related("driver")
            .order_by("position")[:3]
        )

    context = {
        "season": current_season,
        "driver_count": active_drivers.count(),
        "team_count": active_drivers.values("team").distinct().count(),
        "race_count": season_races.count(),
        "next_race": next_race,
        "championship_standings": championship_standings,
        "driver_spotlight": driver_spotlight,
        "latest_race": latest_race,
    }

    return render(request, "index.html", context)

# ============================= DRIVERS =============================

def drivers(request):

    driver_records = Driver.objects.filter(
        is_active=True
    ).order_by("surname", "name")

    drivers = []

    for driver in driver_records:
        drivers.append({
            "driverId": driver.driver_id or "",
            "name": driver.name,
            "surname": driver.surname,
            "teamId": driver.team,
            "number": driver.number,
            "nationality": driver.nationality,
            "shortName": driver.short_name,
            "url": driver.profile_url,
        })

    return render(
        request,
        "pages/drivers.html",
        {
            "drivers": drivers,
            "api_error": None,
        },
    )


# ============================= TEAMS =============================
def teams(request):
    teams = [
        {
            'name': 'McLaren',
            'slug': 'mclaren',
            'short_name': 'MCL',
            'car_image': 'f1app/images/teams/mclaren.webp',
        },
        {
            'name': 'Mercedes',
            'slug': 'mercedes',
            'short_name': 'MER',
            'car_image': 'f1app/images/teams/mercedes.webp',
        },
        {
            'name': 'Red Bull Racing',
            'slug': 'red-bull-racing',
            'short_name': 'RBR',
            'car_image': 'f1app/images/teams/redbull.webp',
        },
        {
            'name': 'Ferrari',
            'slug': 'ferrari',
            'short_name': 'FER',
            'car_image': 'f1app/images/teams/ferrari.webp',
        },
        {
            'name': 'Williams',
            'slug': 'williams',
            'short_name': 'WIL',
            'car_image': 'f1app/images/teams/williams.webp',
        },
        {
            'name': 'Racing Bulls',
            'slug': 'racing-bulls',
            'short_name': 'RB',
            'car_image': 'f1app/images/teams/racing-bulls.webp',
        },
        {
            'name': 'Aston Martin',
            'slug': 'aston-martin',
            'short_name': 'AMR',
            'car_image': 'f1app/images/teams/aston-martin.webp',
        },
        {
            'name': 'Haas',
            'slug': 'haas',
            'short_name': 'HAA',
            'car_image': 'f1app/images/teams/haas.webp',
        },
        {
            'name': 'Audi',
            'slug': 'audi',
            'short_name': 'AUD',
            'car_image': 'f1app/images/teams/audi.webp',
        },
        {
            'name': 'Alpine',
            'slug': 'alpine',
            'short_name': 'ALP',
            'car_image': 'f1app/images/teams/alpine.webp',
        },
        {
            'name': 'Cadillac',
            'slug': 'cadillac',
            'short_name': 'CAD',
            'car_image': 'f1app/images/teams/cadillac.webp',
        },
    ]

    return render(request, 'pages/teams.html', {'teams': teams})


def team_detail(request, slug):
    teams = {
        'mclaren': {
            'name': 'McLaren',
            'short_name': 'MCL',
            'car_image': 'f1app/images/teams/mclaren.webp',
        },
        'mercedes': {
            'name': 'Mercedes',
            'short_name': 'MER',
            'car_image': 'f1app/images/teams/mercedes.webp',
        },
        'red-bull-racing': {
            'name': 'Red Bull Racing',
            'short_name': 'RBR',
            'car_image': 'f1app/images/teams/redbull.webp',
        },
        'ferrari': {
            'name': 'Ferrari',
            'short_name': 'FER',
            'car_image': 'f1app/images/teams/ferrari.webp',
        },
        'williams': {
            'name': 'Williams',
            'short_name': 'WIL',
            'car_image': 'f1app/images/teams/williams.webp',
        },
        'racing-bulls': {
            'name': 'Racing Bulls',
            'short_name': 'RB',
            'car_image': 'f1app/images/teams/racing-bulls.webp',
        },
        'aston-martin': {
            'name': 'Aston Martin',
            'short_name': 'AMR',
            'car_image': 'f1app/images/teams/aston-martin.webp',
        },
        'haas': {
            'name': 'Haas',
            'short_name': 'HAA',
            'car_image': 'f1app/images/teams/haas.webp',
        },
        'audi': {
            'name': 'Audi',
            'short_name': 'AUD',
            'car_image': 'f1app/images/teams/audi.webp',
        },
        'alpine': {
            'name': 'Alpine',
            'short_name': 'ALP',
            'car_image': 'f1app/images/teams/alpine.webp',
        },
        'cadillac': {
            'name': 'Cadillac',
            'short_name': 'CAD',
            'car_image': 'f1app/images/teams/cadillac.webp',
        },
    }

    team = teams.get(slug)

    if team is None:
        return redirect('teams')

    return render(
        request,
        'pages/team_detail.html',
        {'team': team}
    )

# ============================= RACES =============================

def races(request):

    available_seasons = list(
        Race.objects.order_by()
        .values_list("season", flat=True)
        .distinct()
        .order_by("-season")
    )

    selected_season = request.GET.get("season", "2026")

    try:
        selected_season = int(selected_season)
    except (TypeError, ValueError):
        selected_season = 2026

    if available_seasons and selected_season not in available_seasons:
        selected_season = available_seasons[0]

    race_records = Race.objects.filter(
        season=selected_season
    ).order_by("round")

    context = {
        "races": race_records,
        "selected_season": selected_season,
        "available_seasons": available_seasons,
        "race_count": race_records.count(),
    }

    return render(request, "pages/races.html", context)


# ============================= STANDINGS =============================
def standings(request):
    # Drivers' Championship
    drivers = list(
        Driver.objects.filter(is_active=True)
        .order_by("-points", "name", "surname")
    )

    highest_driver_points = max(
        (driver.points for driver in drivers),
        default=0
    )

    for position, driver in enumerate(drivers, start=1):
        driver.position = position

        if highest_driver_points > 0:
            driver.bar_pct = (
                driver.points / highest_driver_points
            ) * 100
        else:
            driver.bar_pct = 0

    # Constructors' Championship
    constructors = list(
        Driver.objects.filter(is_active=True)
        .values("team")
        .annotate(
            points=Sum("points"),
            driver_count=Count("id")
        )
        .order_by("-points", "team")
    )

    highest_team_points = max(
        (team["points"] or 0 for team in constructors),
        default=0
    )

    for position, team in enumerate(constructors, start=1):
        team["position"] = position

        if highest_team_points > 0:
            team["bar_pct"] = (
                (team["points"] or 0) / highest_team_points
            ) * 100
        else:
            team["bar_pct"] = 0

    context = {
        "drivers": drivers,
        "constructors": constructors,
        "driver_count": len(drivers),
        "constructor_count": len(constructors),
    }

    return render(request, "pages/standings.html", context)


# ============================= ANALYTICS =============================

@login_required(login_url='login')
def analytics(request):
    return render(request, "pages/analytics.html")


# ============================= OPENF1 API =============================

@login_required(login_url='login')
@require_GET
def analytics_seasons(request):

    current_year = timezone.localdate().year

    seasons = list(
        range(current_year, 2022, -1)
    )

    return JsonResponse({
        "seasons": seasons
    })

@login_required(login_url='login')
@require_GET
def analytics_meetings(request):

    year = request.GET.get("year")

    try:
        year = int(year)

        if year < 2023 or year > timezone.localdate().year:
            raise ValueError

        meetings = openf1_get(
            "meetings",
            {"year": year}
        )

        meetings.sort(
            key=lambda meeting: meeting.get("date_start") or ""
        )

        return JsonResponse({
            "meetings": [
                {
                    "meeting_key": meeting["meeting_key"],
                    "meeting_name": meeting["meeting_name"],
                    "country_name": meeting.get("country_name", ""),
                    "location": meeting.get("location", "")
                }
                for meeting in meetings
            ]
        })

    except (ValueError, TypeError):
        return JsonResponse(
            {"error": "Invalid season selected."},
            status=400
        )

    except Exception:
        return JsonResponse(
            {"error": "Unable to retrieve Grand Prix data from OpenF1."},
            status=502
        )

@login_required(login_url='login')
@require_GET
def analytics_sessions(request):

    meeting_key = request.GET.get("meeting_key")

    try:
        meeting_key = int(meeting_key)

        sessions = openf1_get(
            "sessions",
            {"meeting_key": meeting_key}
        )

        sessions.sort(
            key=lambda session: session.get("date_start") or ""
        )

        return JsonResponse({
            "sessions": [
                {
                    "session_key": session["session_key"],
                    "session_name": session["session_name"],
                    "session_type": session.get("session_type", ""),
                    "date_start": session.get("date_start", "")
                }
                for session in sessions
            ]
        })

    except (ValueError, TypeError):
        return JsonResponse(
            {"error": "Invalid Grand Prix selected."},
            status=400
        )

    except Exception:
        return JsonResponse(
            {"error": "Unable to retrieve session data from OpenF1."},
            status=502
        )

@login_required(login_url='login')
@require_GET
def analytics_drivers(request):

    session_key = request.GET.get("session_key")

    try:
        session_key = int(session_key)

        drivers = openf1_get(
            "drivers",
            {"session_key": session_key}
        )

        drivers.sort(
            key=lambda driver: driver.get("driver_number", 0)
        )

        return JsonResponse({
            "drivers": [
                {
                    "driver_number": driver["driver_number"],
                    "full_name": driver.get("full_name", ""),
                    "name_acronym": driver.get("name_acronym", ""),
                    "team_name": driver.get("team_name", ""),
                    "team_colour": driver.get("team_colour", "")
                }
                for driver in drivers
            ]
        })

    except (ValueError, TypeError):
        return JsonResponse(
            {"error": "Invalid session selected."},
            status=400
        )

    except Exception:
        return JsonResponse(
            {"error": "Unable to retrieve driver data from OpenF1."},
            status=502
        )

@login_required(login_url='login')
@require_GET
def analytics_telemetry(request):
    session_key = request.GET.get("session_key")
    driver_number = request.GET.get("driver_number")

    try:
        session_key = int(session_key)
        driver_number = int(driver_number)

        # Retrieve the selected driver's recorded laps.
        laps = openf1_get("laps", {
            "session_key": session_key,
            "driver_number": driver_number
        })

        # Keep laps that have a recorded start time and duration.
        valid_laps = [
            lap for lap in laps
            if lap.get("date_start") and lap.get("lap_duration")
        ]

        if not valid_laps:
            return JsonResponse({
                "error": "No completed lap data is available for this driver."
            }, status=404)

        # Select the latest completed lap.
        latest_lap = max(
            valid_laps,
            key=lambda lap: lap.get("lap_number", 0)
        )

        lap_start = parse_datetime(latest_lap["date_start"])

        if lap_start is None:
            return JsonResponse({
                "error": "The lap timestamp could not be read."
            }, status=404)

        # Fetch telemetry only for this lap, rather than the entire session.
        # A small buffer accounts for the approximate lap start timestamp.
        date_from = lap_start - timedelta(seconds=2)
        date_to = (
            lap_start
            + timedelta(seconds=float(latest_lap["lap_duration"]))
            + timedelta(seconds=2)
        )

        telemetry = openf1_get("car_data", {
            "session_key": session_key,
            "driver_number": driver_number,
            "date>": date_from.isoformat(),
            "date<": date_to.isoformat()
        })

        telemetry.sort(key=lambda sample: sample.get("date", ""))

        if not telemetry:
            return JsonResponse({
                "error": "No car telemetry samples were found for this lap."
            }, status=404)

        # Use the most recent recorded sample for the metric cards.
        latest_sample = telemetry[-1]

        return JsonResponse({
            "lap_number": latest_lap["lap_number"],
            "lap_duration": latest_lap["lap_duration"],
            "recorded_samples": len(telemetry),
            "latest": {
                "speed": latest_sample.get("speed"),
                "rpm": latest_sample.get("rpm"),
                "gear": latest_sample.get("n_gear"),
                "throttle": latest_sample.get("throttle"),
                "brake": latest_sample.get("brake"),
                "drs": latest_sample.get("drs"),
                "date": latest_sample.get("date")
            },
            "samples": [
                {
                    "date": sample.get("date"),
                    "speed": sample.get("speed"),
                    "rpm": sample.get("rpm"),
                    "gear": sample.get("n_gear"),
                    "throttle": sample.get("throttle"),
                    "brake": sample.get("brake"),
                    "drs": sample.get("drs")
                }
                for sample in telemetry
            ]
        })

    except (ValueError, TypeError):
        return JsonResponse({
            "error": "Invalid session or driver selection."
        }, status=400)

    except Exception:
        return JsonResponse({
            "error": "Unable to retrieve telemetry from OpenF1."
        }, status=502)

@login_required(login_url='login')
@require_GET
def analytics_track_location(request):
    session_key = request.GET.get("session_key")
    driver_number = request.GET.get("driver_number")

    try:
        session_key = int(session_key)
        driver_number = int(driver_number)

        # Retrieve the driver's recorded laps.
        laps = openf1_get("laps", {
            "session_key": session_key,
            "driver_number": driver_number
        })

        valid_laps = [
            lap for lap in laps
            if lap.get("date_start") and lap.get("lap_duration")
        ]

        if not valid_laps:
            return JsonResponse({
                "error": "No completed lap is available for track mapping."
            }, status=404)

        # Select the same latest completed lap used by telemetry.
        latest_lap = max(
            valid_laps,
            key=lambda lap: lap.get("lap_number", 0)
        )

        lap_start = parse_datetime(latest_lap["date_start"])

        if lap_start is None:
            return JsonResponse({
                "error": "Unable to read the lap timestamp."
            }, status=404)

        lap_duration = float(latest_lap["lap_duration"])

        date_from = lap_start - timedelta(seconds=2)
        date_to = (
            lap_start
            + timedelta(seconds=lap_duration)
            + timedelta(seconds=2)
        )

        # Retrieve actual recorded track coordinates.
        locations = openf1_get("location", {
            "session_key": session_key,
            "driver_number": driver_number,
            "date>": date_from.isoformat(),
            "date<": date_to.isoformat()
        })

        # Remove records without usable coordinates.
        valid_locations = [
            point for point in locations
            if point.get("x") is not None
            and point.get("y") is not None
        ]

        valid_locations.sort(
            key=lambda point: point.get("date", "")
        )

        if len(valid_locations) < 2:
            return JsonResponse({
                "error": "Not enough recorded location points are available for this lap."
            }, status=404)

        return JsonResponse({
            "lap_number": latest_lap["lap_number"],
            "recorded_points": len(valid_locations),
            "points": [
                {
                    "x": point["x"],
                    "y": point["y"],
                    "date": point.get("date")
                }
                for point in valid_locations
            ]
        })

    except (ValueError, TypeError):
        return JsonResponse({
            "error": "Invalid session or driver selection."
        }, status=400)

    except Exception:
        return JsonResponse({
            "error": "Unable to retrieve track location data from OpenF1."
        }, status=502)
        

# ============================= LAP PERFORMANCE =============================

@login_required(login_url='login')
@require_GET
def analytics_lap_performance(request):

    session_key = request.GET.get("session_key")
    driver_number = request.GET.get("driver_number")

    try:
        session_key = int(session_key)
        driver_number = int(driver_number)

        # Retrieve all recorded laps for the selected driver and session.
        laps = openf1_get("laps", {
            "session_key": session_key,
            "driver_number": driver_number
        })

        # Keep records with a valid lap number.
        valid_laps = [
            lap for lap in laps
            if lap.get("lap_number") is not None
        ]

        # Sort laps in ascending order.
        valid_laps.sort(
            key=lambda lap: lap.get("lap_number", 0)
        )

        if not valid_laps:
            return JsonResponse({
                "error": "No lap timing data is available for this driver."
            }, status=404)

        return JsonResponse({
            "lap_count": len(valid_laps),

            "laps": [
                {
                    "lap_number": lap.get("lap_number"),
                    "lap_duration": lap.get("lap_duration"),
                    "sector_1": lap.get("duration_sector_1"),
                    "sector_2": lap.get("duration_sector_2"),
                    "sector_3": lap.get("duration_sector_3"),
                }
                for lap in valid_laps
            ]
        })

    except (ValueError, TypeError):
        return JsonResponse({
            "error": "Invalid session or driver selection."
        }, status=400)

    except Exception:
        return JsonResponse({
            "error": "Unable to retrieve lap timing data from OpenF1."
        }, status=502)


# ============================= TYRE STINT ANALYSIS =============================

@login_required(login_url='login')
@require_GET
def analytics_tyre_stints(request):

    session_key = request.GET.get("session_key")
    driver_number = request.GET.get("driver_number")

    try:
        session_key = int(session_key)
        driver_number = int(driver_number)

        # Retrieve recorded tyre stint information.
        stints = openf1_get("stints", {
            "session_key": session_key,
            "driver_number": driver_number
        })

        # Sort stints by stint number.
        stints.sort(
            key=lambda stint: stint.get("stint_number") or 0
        )

        if not stints:
            return JsonResponse({
                "error": "No tyre stint information is available for this driver."
            }, status=404)

        tyre_data = []

        for stint in stints:

            lap_start = stint.get("lap_start")
            lap_end = stint.get("lap_end")

            # Calculate the number of laps in this stint.
            lap_count = None

            if lap_start is not None and lap_end is not None:
                lap_count = max(0, lap_end - lap_start + 1)

            tyre_data.append({
                "stint_number": stint.get("stint_number"),
                "compound": stint.get("compound"),
                "lap_start": lap_start,
                "lap_end": lap_end,
                "lap_count": lap_count,
                "tyre_age_at_start": stint.get("tyre_age_at_start")
            })

        return JsonResponse({
            "stint_count": len(tyre_data),
            "stints": tyre_data
        })

    except (ValueError, TypeError):
        return JsonResponse({
            "error": "Invalid session or driver selection."
        }, status=400)

    except Exception:
        return JsonResponse({
            "error": "Unable to retrieve tyre stint data from OpenF1."
        }, status=502)  

# ============================= LOGIN =================================

def login_view(request):

    if request.user.is_authenticated:
        return redirect('home')

    if request.method == 'POST':

        username = request.POST.get('username')
        password = request.POST.get('password')

        # Check if username exists
        if not User.objects.filter(username=username).exists():

            messages.error(
                request,
                'Account does not exist. Please check your username.'
            )

            return redirect('login')

        # Check username and password
        user = authenticate(
            request,
            username=username,
            password=password
        )

        if user is not None:

            login(request, user)

            return redirect('home')

        else:

            messages.error(
                request,
                'Incorrect password. Please try again.'
            )

            return redirect('login')

    return render(request, 'pages/login.html')

# ============================= LOGOUT =============================
def logout_view(request):
    logout(request)
    return redirect('home')


# ============================= SIGNUP =============================

def signup_view(request):

    if request.method == 'POST':

        username = request.POST.get('username', '').strip()
        email = request.POST.get('email', '').strip()
        password = request.POST.get('password', '')
        confirm_password = request.POST.get('confirm_password', '')

        # Check required fields
        if not username or not email or not password or not confirm_password:
            messages.error(
                request,
                'Please fill in all the fields.'
            )
            return redirect('signup')

        # Check username length
        if len(username) < 3:
            messages.error(
                request,
                'Username must be at least 3 characters long.'
            )
            return redirect('signup')

        # Check password length
        if len(password) < 6:
            messages.error(
                request,
                'Password must be at least 6 characters long.'
            )
            return redirect('signup')

        # Check password confirmation
        if password != confirm_password:
            messages.error(
                request,
                'Passwords do not match.'
            )
            return redirect('signup')

        # Check whether username already exists
        if User.objects.filter(username=username).exists():
            messages.error(
                request,
                'Username already exists.'
            )
            return redirect('signup')

        # Check whether email already exists
        if User.objects.filter(email__iexact=email).exists():
            messages.error(
                request,
                'Email is already registered.'
            )
            return redirect('signup')

        # Create user
        user = User.objects.create_user(
            username=username,
            email=email,
            password=password
        )

        messages.success(
            request,
            'Account created successfully. You can now log in.'
        )

        return redirect('login')

    return render(request, 'pages/signup.html')



# ============================= RACE NOTES: READ =============================

@login_required
def race_notes(request):

    # Retrieve notes belonging to the logged-in user
    notes = RaceNote.objects.filter(user=request.user)

    # Divide records into pages of 5
    paginator = Paginator(notes, 2)

    # Get the requested page number from the URL
    page_number = request.GET.get('page')

    # Return the requested page
    page_obj = paginator.get_page(page_number)

    return render(
        request,
        'pages/race_notes.html',
        {
            'page_obj': page_obj,
            'notes': page_obj,
        }
    )


# ============================= RACE NOTES: CREATE =============================

@login_required
def race_note_create(request):
    if request.method == 'POST':
        form = RaceNoteForm(request.POST)

        if form.is_valid():
            note = form.save(commit=False)
            note.user = request.user
            note.save()

            messages.success(request, 'Race note created successfully.')
            return redirect('race_notes')
    else:
        form = RaceNoteForm()

    return render(
        request,
        'pages/race_note_form.html',
        {
            'form': form,
            'page_title': 'Add Race Note',
        }
    )


# ============================= RACE NOTES: UPDATE =============================

@login_required
def race_note_update(request, pk):
    note = get_object_or_404(
        RaceNote,
        pk=pk,
        user=request.user
    )

    if request.method == 'POST':
        form = RaceNoteForm(request.POST, instance=note)

        if form.is_valid():
            form.save()
            messages.success(request, 'Race note updated successfully.')
            return redirect('race_notes')
    else:
        form = RaceNoteForm(instance=note)

    return render(
        request,
        'pages/race_note_form.html',
        {
            'form': form,
            'page_title': 'Edit Race Note',
        }
    )


# ============================= RACE NOTES: DELETE =============================

@login_required
def race_note_delete(request, pk):
    note = get_object_or_404(
        RaceNote,
        pk=pk,
        user=request.user
    )

    if request.method == 'POST':
        note.delete()
        messages.success(request, 'Race note deleted successfully.')
        return redirect('race_notes')

    return render(
        request,
        'pages/race_note_confirm_delete.html',
        {'note': note}
    )



# ============================= USER PROFILE =============================

@login_required
def profile_view(request):

    profile, created = UserProfile.objects.get_or_create(
        user=request.user
    )

    if request.method == 'POST':

        action = request.POST.get('action')

        # UPDATE ACCOUNT DETAILS
        if action == 'update_details':

            user_form = UserUpdateForm(
                request.POST,
                instance=request.user
            )

            if user_form.is_valid():

                user_form.save()

                messages.success(
                    request,
                    'Account details updated successfully.'
                )

                return redirect('profile')

            image_form = UserProfileForm(instance=profile)

        # UPDATE PROFILE PICTURE
        else:

            image_form = UserProfileForm(
                request.POST,
                request.FILES,
                instance=profile
            )

            if image_form.is_valid():

                # Save the old image filename before updating
                old_image_name = (
                    profile.profile_image.name
                    if profile.profile_image else None
                )

                updated_profile = image_form.save()

                new_image_name = (
                    updated_profile.profile_image.name
                    if updated_profile.profile_image else None
                )

                # Delete the old image if a new one was uploaded
                if old_image_name and old_image_name != new_image_name:
                    profile.profile_image.storage.delete(old_image_name)

                messages.success(
                    request,
                    'Profile picture updated successfully.'
                )

                return redirect('profile')

            user_form = UserUpdateForm(instance=request.user)

    else:

        user_form = UserUpdateForm(instance=request.user)
        image_form = UserProfileForm(instance=profile)

    return render(
        request,
        'pages/profile.html',
        {
            'profile': profile,
            'form': image_form,
            'user_form': user_form
        }
    )



# ============================= REMOVE PROFILE IMAGE =============================

@login_required
@require_POST
def remove_profile_image(request):

    # Find the logged-in user's profile
    profile, created = UserProfile.objects.get_or_create(
        user=request.user
    )

    # Check whether a profile image exists
    if profile.profile_image:

        # Delete the physical image file
        profile.profile_image.delete(save=False)

        # Clear the database field
        profile.profile_image = None
        profile.save()

        messages.success(
            request,
            'Profile picture removed successfully.'
        )

    else:
        messages.info(
            request,
            'You do not have a profile picture to remove.'
        )

    return redirect('profile')
