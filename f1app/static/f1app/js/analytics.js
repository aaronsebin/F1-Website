
document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // 1. HTML ELEMENT REFERENCES
    // ==========================================

    const seasonSelect = document.getElementById("telemetry-season");
    const grandPrixSelect = document.getElementById("telemetry-grand-prix");
    const sessionSelect = document.getElementById("telemetry-session");
    const driverSelect = document.getElementById("telemetry-driver");

    const filterNote = document.querySelector(".filter-note");
    const statusText = document.querySelector(".data-source-status small");

    // Telemetry graph
    const telemetryCanvas = document.getElementById("telemetry-chart");
    const chartEmptyState = document.getElementById("telemetry-chart-empty");

    // Track map
    const trackCanvas = document.getElementById("track-map-canvas");
    const trackEmptyState = document.getElementById("track-map-empty");

    // Lap performance
    const lapTableBody = document.getElementById("lap-performance-body");
    const lapPanelStatus = document.querySelector(".lap-panel .panel-tag");

    const lapPagination = document.getElementById("lap-pagination");
    const lapPrevButton = document.getElementById("lap-prev");
    const lapNextButton = document.getElementById("lap-next");
    const lapPageInfo = document.getElementById("lap-page-info");

    // Tyre stint analysis
    const tyreStintContent = document.getElementById("tyre-stint-content");
    const tyreStintEmpty = document.getElementById("tyre-stint-empty");
    const tyreStintStatus = document.getElementById("tyre-stint-status");

    // Tyre timeline
    const tyreStintTimeline = document.getElementById("tyre-stint-timeline");

    // Pagination settings
    const LAPS_PER_PAGE = 10;

    // Stored data
    let lastTelemetrySamples = [];
    let lastTrackPoints = [];

    let allLapData = [];
    let currentLapPage = 1;

    // Request IDs prevent older requests overwriting newer selections.
    let telemetryRequestId = 0;
    let trackRequestId = 0;
    let lapRequestId = 0;
    let tyreStintRequestId = 0;


    // ==========================================
    // 2. CHECK REQUIRED ELEMENTS
    // ==========================================

    if (!seasonSelect || !grandPrixSelect || !sessionSelect || !driverSelect) {
        console.error("Analytics dropdown elements could not be found.");
        return;
    }


    // ==========================================
    // 3. DROPDOWN FUNCTIONS
    // ==========================================

    function populateSelect(select, items, placeholder, valueField, labelFunction) {

        select.innerHTML = "";

        const defaultOption = document.createElement("option");

        defaultOption.value = "";
        defaultOption.textContent = placeholder;

        select.appendChild(defaultOption);

        items.forEach(item => {

            const option = document.createElement("option");

            option.value = item[valueField];
            option.textContent = labelFunction(item);

            select.appendChild(option);

        });

        select.disabled = items.length === 0;
    }


    // ==========================================
    // 4. API FETCH FUNCTION
    // ==========================================

    async function fetchData(url) {

        const response = await fetch(url);

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load data.");
        }

        return data;
    }


    // ==========================================
    // 5. ERROR MESSAGE
    // ==========================================

    function showError(message) {

        if (filterNote) {
            filterNote.textContent = message;
        }

        console.error(message);
    }


    // ==========================================
    // 6. RESET DROPDOWNS
    // ==========================================

    function resetGrandPrix() {

        populateSelect(
            grandPrixSelect,
            [],
            "Select a season first",
            "meeting_key",
            item => item.meeting_name
        );

        resetSession();
    }


    function resetSession() {

        populateSelect(
            sessionSelect,
            [],
            "Select a Grand Prix first",
            "session_key",
            item => item.session_name
        );

        resetDriver();
    }


    function resetDriver() {

        populateSelect(
            driverSelect,
            [],
            "Select a session first",
            "driver_number",
            item => item.full_name
        );
    }


    // ==========================================
    // 7. LOAD SEASONS
    // ==========================================

    async function loadSeasons() {

        try {

            const data = await fetchData("/analytics/api/seasons/");

            populateSelect(
                seasonSelect,
                data.seasons.map(year => ({ year })),
                "Select a season",
                "year",
                item => item.year
            );

            if (data.seasons.length > 0) {

                seasonSelect.value = data.seasons[0].year;

                if (statusText) {
                    statusText.textContent = "Connected to OpenF1";
                }

                await loadMeetings(seasonSelect.value);

            } else {

                showError("No historical seasons are available.");
            }

        } catch (error) {

            showError("Could not load seasons. " + error.message);

            if (statusText) {
                statusText.textContent = "Connection unavailable";
            }
        }
    }


    // ==========================================
    // 8. LOAD GRAND PRIX EVENTS
    // ==========================================

    async function loadMeetings(year) {

        resetGrandPrix();

        if (!year) return;

        if (filterNote) {
            filterNote.textContent = "Loading Grand Prix events...";
        }

        try {

            const data = await fetchData(
                `/analytics/api/meetings/?year=${encodeURIComponent(year)}`
            );

            populateSelect(
                grandPrixSelect,
                data.meetings,
                "Select a Grand Prix",
                "meeting_key",
                meeting => meeting.meeting_name +
                    (meeting.location ? " - " + meeting.location : "")
            );

            if (filterNote) {

                filterNote.textContent = data.meetings.length
                    ? "Select a Grand Prix to view its recorded sessions."
                    : "No Grand Prix data is available for this season.";
            }

        } catch (error) {

            showError(error.message);
        }
    }


    // ==========================================
    // 9. LOAD SESSIONS
    // ==========================================

    async function loadSessions(meetingKey) {

        resetSession();

        if (!meetingKey) return;

        if (filterNote) {
            filterNote.textContent = "Loading available sessions...";
        }

        try {

            const data = await fetchData(
                `/analytics/api/sessions/?meeting_key=${encodeURIComponent(meetingKey)}`
            );

            populateSelect(
                sessionSelect,
                data.sessions,
                "Select a session",
                "session_key",
                session => session.session_name +
                    (session.session_type ? " (" + session.session_type + ")" : "")
            );

            if (filterNote) {

                filterNote.textContent = data.sessions.length
                    ? "Select a session to view its participating drivers."
                    : "No session data is available for this Grand Prix.";
            }

        } catch (error) {

            showError(error.message);
        }
    }


    // ==========================================
    // 10. LOAD DRIVERS
    // ==========================================

    async function loadDrivers(sessionKey) {

        resetDriver();

        if (!sessionKey) return;

        if (filterNote) {
            filterNote.textContent = "Loading participating drivers...";
        }

        try {

            const data = await fetchData(
                `/analytics/api/drivers/?session_key=${encodeURIComponent(sessionKey)}`
            );

            populateSelect(
                driverSelect,
                data.drivers,
                "Select a driver",
                "driver_number",
                driver => `${driver.full_name} (#${driver.driver_number}) - ${driver.team_name}`
            );

            if (filterNote) {

                filterNote.textContent = data.drivers.length
                    ? "Select a driver to continue to telemetry analysis."
                    : "No driver information is available for this session.";
            }

        } catch (error) {

            showError(error.message);
        }
    }


    // ==========================================
    // 11. FORMAT LAP TIME
    // ==========================================

    function formatLapTime(seconds) {

        if (seconds === null || seconds === undefined) {
            return "--";
        }

        const value = Number(seconds);

        if (!Number.isFinite(value)) {
            return "--";
        }

        const minutes = Math.floor(value / 60);
        const remainingSeconds = (value % 60).toFixed(3);

        return `${minutes}:${remainingSeconds.padStart(6, "0")}`;
    }


    // ==========================================
    // 12. DRS STATUS
    // ==========================================

    function getDRSStatus(value) {

        if (value === 0 || value === 1) {
            return "OFF";
        }

        if (value === 8) {
            return "ELIGIBLE";
        }

        if ([10, 12, 14].includes(value)) {
            return "ON";
        }

        return "UNKNOWN";
    }


    // ==========================================
    // 13. DRAW TELEMETRY GRAPH
    // ==========================================

    function drawTelemetryChart(samples) {

        if (!telemetryCanvas || !samples || samples.length < 2) {
            return;
        }

        const canvas = telemetryCanvas;
        const context = canvas.getContext("2d");

        const width = canvas.clientWidth || 1200;
        const height = 560;

        const pixelRatio = window.devicePixelRatio || 1;

        canvas.width = width * pixelRatio;
        canvas.height = height * pixelRatio;

        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

        const left = 76;
        const right = 24;
        const top = 24;
        const bottom = 42;

        const plotWidth = width - left - right;
        const panelGap = 16;

        const panelHeight =
            (height - top - bottom - panelGap * 3) / 4;

        const series = [
            {
                key: "speed",
                label: "SPEED",
                unit: "km/h",
                color: "#e3262e"
            },
            {
                key: "rpm",
                label: "RPM",
                unit: "rpm",
                color: "#e5e7eb"
            },
            {
                key: "throttle",
                label: "THROTTLE",
                unit: "%",
                color: "#43c58a"
            },
            {
                key: "brake",
                label: "BRAKE",
                unit: "%",
                color: "#e7b64c"
            }
        ];

        context.clearRect(0, 0, width, height);

        series.forEach((item, seriesIndex) => {

            const values = samples
                .map(sample => Number(sample[item.key]))
                .filter(value => Number.isFinite(value));

            const panelTop =
                top + seriesIndex * (panelHeight + panelGap);

            const panelBottom = panelTop + panelHeight;

            context.fillStyle = "rgba(255,255,255,0.025)";

            context.fillRect(
                left,
                panelTop,
                plotWidth,
                panelHeight
            );

            context.strokeStyle = "rgba(255,255,255,0.12)";

            context.beginPath();
            context.moveTo(left, panelBottom);
            context.lineTo(width - right, panelBottom);
            context.stroke();

            context.fillStyle = "#a7a7ad";
            context.textAlign = "left";
            context.font = "12px Arial";

            context.fillText(
                item.label,
                left + 8,
                panelTop + 18
            );

            if (values.length < 2) {

                context.fillText(
                    "No recorded values",
                    left + 8,
                    panelTop + 36
                );

                return;
            }

            let min = Math.min(...values);
            let max = Math.max(...values);

            if (item.key === "brake") {

                min = 0;
                max = 100;

            } else if (min === max) {

                min -= 1;
                max += 1;
            }

            const range = max - min || 1;

            context.fillStyle = "#85858d";
            context.textAlign = "right";

            context.fillText(
                `${Math.round(max)} ${item.unit}`,
                left - 9,
                panelTop + 12
            );

            context.fillText(
                `${Math.round(min)} ${item.unit}`,
                left - 9,
                panelBottom - 2
            );

            context.strokeStyle = item.color;
            context.lineWidth = 2;

            context.beginPath();

            let started = false;

            samples.forEach((sample, index) => {

                const value = Number(sample[item.key]);

                if (!Number.isFinite(value)) {
                    started = false;
                    return;
                }

                const x =
                    left + (index / (samples.length - 1)) * plotWidth;

                const y =
                    panelBottom -
                    ((value - min) / range) * (panelHeight - 12) - 6;

                if (!started) {
                    context.moveTo(x, y);
                    started = true;
                } else {
                    context.lineTo(x, y);
                }

            });

            context.stroke();

        });

        context.fillStyle = "#85858d";
        context.textAlign = "center";

        context.fillText(
            "RECORDED TELEMETRY SAMPLES ACROSS THE SELECTED LAP",
            left + plotWidth / 2,
            height - 12
        );
    }


    // ==========================================
    // 14. LOAD TELEMETRY
    // ==========================================

    async function loadTelemetry(sessionKey, driverNumber) {

        const requestId = ++telemetryRequestId;

        const metricValues =
            document.querySelectorAll(".metric-card strong");

        const chartStatus = document.querySelector(
            ".telemetry-chart-container"
        );

        if (!sessionKey || !driverNumber) return;

        lastTelemetrySamples = [];

        if (telemetryCanvas) {
            telemetryCanvas.hidden = true;
        }

        if (chartEmptyState) {
            chartEmptyState.hidden = false;
        }

        if (filterNote) {
            filterNote.textContent =
                "Loading recorded telemetry for the selected driver...";
        }

        if (statusText) {
            statusText.textContent = "Retrieving historical telemetry...";
        }

        try {

            const data = await fetchData(
                `/analytics/api/telemetry/?session_key=${encodeURIComponent(sessionKey)}&driver_number=${encodeURIComponent(driverNumber)}`
            );

            if (requestId !== telemetryRequestId) return;

            const values = data.latest;

            if (!values) {
                throw new Error("No telemetry samples are available.");
            }

            const metrics = [
                values.speed ?? "--",
                values.rpm ?? "--",
                values.gear ?? "--",

                values.throttle !== null && values.throttle !== undefined
                    ? `${values.throttle}%`
                    : "--",

                values.brake === 100
                    ? "ON"
                    : values.brake === 0
                        ? "OFF"
                        : "--",

                getDRSStatus(values.drs)
            ];

            metricValues.forEach((element, index) => {

                if (metrics[index] !== undefined) {
                    element.textContent = metrics[index];
                }

            });

            lastTelemetrySamples = data.samples || [];

            if (lastTelemetrySamples.length >= 2 && telemetryCanvas) {

                telemetryCanvas.hidden = false;

                if (chartEmptyState) {
                    chartEmptyState.hidden = true;
                }

                drawTelemetryChart(lastTelemetrySamples);

            }

            if (filterNote) {
                filterNote.textContent =
                    `Showing the latest recorded sample from lap ${data.lap_number}. ` +
                    `${data.recorded_samples} telemetry samples retrieved.`;
            }

            if (statusText) {
                statusText.textContent = "Historical telemetry loaded";
            }

            console.log("Telemetry successfully loaded:", data);

        } catch (error) {

            if (requestId !== telemetryRequestId) return;

            lastTelemetrySamples = [];

            if (telemetryCanvas) {
                telemetryCanvas.hidden = true;
            }

            if (chartEmptyState) {
                chartEmptyState.hidden = false;
            }

            metricValues.forEach(element => {
                element.textContent = "--";
            });

            if (filterNote) {
                filterNote.textContent = error.message;
            }

            if (statusText) {
                statusText.textContent = "Telemetry unavailable";
            }

            console.error("Telemetry loading error:", error);
        }
    }


    // ==========================================
    // 15. DRAW TRACK MAP
    // ==========================================

    function drawTrackMap(points) {

        if (!trackCanvas || !points || points.length < 2) {
            return;
        }

        const canvas = trackCanvas;
        const context = canvas.getContext("2d");

        const width = canvas.clientWidth || 1000;
        const height = 650;

        const pixelRatio = window.devicePixelRatio || 1;

        canvas.width = width * pixelRatio;
        canvas.height = height * pixelRatio;

        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        context.clearRect(0, 0, width, height);

        const xValues = points.map(point => Number(point.x));
        const yValues = points.map(point => Number(point.y));

        const minX = Math.min(...xValues);
        const maxX = Math.max(...xValues);

        const minY = Math.min(...yValues);
        const maxY = Math.max(...yValues);

        const padding = 65;

        const availableWidth = width - padding * 2;
        const availableHeight = height - padding * 2;

        const rangeX = maxX - minX || 1;
        const rangeY = maxY - minY || 1;

        const scale = Math.min(
            availableWidth / rangeX,
            availableHeight / rangeY
        );

        const circuitWidth = rangeX * scale;
        const circuitHeight = rangeY * scale;

        const offsetX = (width - circuitWidth) / 2;
        const offsetY = (height - circuitHeight) / 2;

        function getCanvasPoint(point) {

            return {
                x: offsetX + (Number(point.x) - minX) * scale,
                y: height - (
                    offsetY + (Number(point.y) - minY) * scale
                )
            };
        }

        // Background grid
        context.strokeStyle = "rgba(255,255,255,0.045)";
        context.lineWidth = 1;

        for (let x = 0; x < width; x += 40) {
            context.beginPath();
            context.moveTo(x, 0);
            context.lineTo(x, height);
            context.stroke();
        }

        for (let y = 0; y < height; y += 40) {
            context.beginPath();
            context.moveTo(0, y);
            context.lineTo(width, y);
            context.stroke();
        }

        // Recorded path
        context.beginPath();

        points.forEach((point, index) => {

            const position = getCanvasPoint(point);

            if (index === 0) {
                context.moveTo(position.x, position.y);
            } else {
                context.lineTo(position.x, position.y);
            }

        });

        context.closePath();

        // Outer glow
        context.strokeStyle = "rgba(227,38,46,0.25)";
        context.lineWidth = 12;
        context.lineJoin = "round";
        context.lineCap = "round";
        context.stroke();

        // Main path
        context.strokeStyle = "#e3262e";
        context.lineWidth = 4;
        context.stroke();

        // Start marker
        const start = getCanvasPoint(points[0]);

        context.beginPath();
        context.arc(start.x, start.y, 7, 0, Math.PI * 2);
        context.fillStyle = "#43c58a";
        context.fill();

        context.strokeStyle = "#ffffff";
        context.lineWidth = 2;
        context.stroke();

        // Finish marker
        const end = getCanvasPoint(points[points.length - 1]);

        context.beginPath();
        context.arc(end.x, end.y, 7, 0, Math.PI * 2);
        context.fillStyle = "#e3262e";
        context.fill();

        context.strokeStyle = "#ffffff";
        context.lineWidth = 2;
        context.stroke();

        // Legend
        context.font = "13px Arial";
        context.textAlign = "left";

        context.fillStyle = "#43c58a";
        context.fillText("START", 20, 28);

        context.fillStyle = "#e3262e";
        context.fillText("RECORDED PATH / FINISH", 90, 28);

        context.fillStyle = "#999999";
        context.textAlign = "right";

        context.fillText(
            `${points.length} recorded position samples`,
            width - 20,
            height - 18
        );
    }


    // ==========================================
    // 16. LOAD TRACK MAP
    // ==========================================

    async function loadTrackMap(sessionKey, driverNumber) {

        const requestId = ++trackRequestId;

        const trackStatus = document.querySelector(
            ".track-panel .panel-tag"
        );

        lastTrackPoints = [];

        if (trackCanvas) {
            trackCanvas.hidden = true;
        }

        if (trackEmptyState) {
            trackEmptyState.hidden = false;
        }

        if (trackStatus) {
            trackStatus.textContent = "LOADING TRACK DATA";
        }

        if (!sessionKey || !driverNumber) return;

        try {

            const data = await fetchData(
                `/analytics/api/track-location/?session_key=${encodeURIComponent(sessionKey)}&driver_number=${encodeURIComponent(driverNumber)}`
            );

            if (requestId !== trackRequestId) return;

            if (!data.points || data.points.length < 2) {
                throw new Error("Not enough recorded track positions are available.");
            }

            lastTrackPoints = data.points;

            trackCanvas.hidden = false;

            if (trackEmptyState) {
                trackEmptyState.hidden = true;
            }

            drawTrackMap(lastTrackPoints);

            if (trackStatus) {
                trackStatus.textContent = `LAP ${data.lap_number} LOADED`;
            }

            console.log("Track location successfully loaded:", data);

        } catch (error) {

            if (requestId !== trackRequestId) return;

            lastTrackPoints = [];

            if (trackCanvas) {
                trackCanvas.hidden = true;
            }

            if (trackEmptyState) {
                trackEmptyState.hidden = false;

                const message = trackEmptyState.querySelector("p");

                if (message) {
                    message.textContent = error.message;
                }
            }

            if (trackStatus) {
                trackStatus.textContent = "TRACK DATA UNAVAILABLE";
            }

            console.error("Track map loading error:", error);
        }
    }


    // ==========================================
    // 17. LAP PERFORMANCE PAGINATION
    // ==========================================

    function renderLapPage() {

        if (!lapTableBody) return;

        const totalPages = Math.ceil(
            allLapData.length / LAPS_PER_PAGE
        );

        if (allLapData.length === 0) {

            lapTableBody.innerHTML = `
                <tr>
                    <td colspan="5" class="empty-state">
                        No lap data available.
                    </td>
                </tr>
            `;

            if (lapPagination) {
                lapPagination.hidden = true;
            }

            return;
        }

        currentLapPage = Math.max(
            1,
            Math.min(currentLapPage, totalPages)
        );

        const startIndex =
            (currentLapPage - 1) * LAPS_PER_PAGE;

        const visibleLaps = allLapData.slice(
            startIndex,
            startIndex + LAPS_PER_PAGE
        );

        lapTableBody.innerHTML = "";

        visibleLaps.forEach(lap => {

            const row = document.createElement("tr");

            const values = [
                lap.lap_number ?? "--",
                formatLapTime(lap.lap_duration),
                formatLapTime(lap.sector_1),
                formatLapTime(lap.sector_2),
                formatLapTime(lap.sector_3)
            ];

            values.forEach(value => {

                const cell = document.createElement("td");

                cell.textContent = value;

                row.appendChild(cell);
            });

            lapTableBody.appendChild(row);
        });

        if (lapPagination) {
            lapPagination.hidden = totalPages <= 1;
        }

        if (lapPageInfo) {
            lapPageInfo.textContent =
                `PAGE ${currentLapPage} OF ${totalPages}`;
        }

        if (lapPrevButton) {
            lapPrevButton.disabled = currentLapPage === 1;
        }

        if (lapNextButton) {
            lapNextButton.disabled = currentLapPage === totalPages;
        }
    }


    // ==========================================
    // 18. LOAD LAP PERFORMANCE
    // ==========================================

    async function loadLapPerformance(sessionKey, driverNumber) {

        const requestId = ++lapRequestId;

        if (!lapTableBody) return;

        allLapData = [];
        currentLapPage = 1;

        if (lapPagination) {
            lapPagination.hidden = true;
        }

        if (!sessionKey || !driverNumber) return;

        lapTableBody.innerHTML = `
            <tr>
                <td colspan="5" class="empty-state">
                    Loading recorded lap times...
                </td>
            </tr>
        `;

        if (lapPanelStatus) {
            lapPanelStatus.textContent = "LOADING LAP DATA";
        }

        try {

            const data = await fetchData(
                `/analytics/api/lap-performance/?session_key=${encodeURIComponent(sessionKey)}&driver_number=${encodeURIComponent(driverNumber)}`
            );

            if (requestId !== lapRequestId) return;

            allLapData = data.laps || [];

            if (allLapData.length === 0) {
                throw new Error("No lap timing data is available.");
            }

            currentLapPage = 1;

            renderLapPage();

            if (lapPanelStatus) {
                lapPanelStatus.textContent =
                    `${allLapData.length} LAPS LOADED`;
            }

            console.log("Lap performance loaded:", data);

        } catch (error) {

            if (requestId !== lapRequestId) return;

            allLapData = [];

            lapTableBody.innerHTML = `
                <tr>
                    <td colspan="5" class="empty-state">
                        ${error.message}
                    </td>
                </tr>
            `;

            if (lapPagination) {
                lapPagination.hidden = true;
            }

            if (lapPanelStatus) {
                lapPanelStatus.textContent = "LAP DATA UNAVAILABLE";
            }

            console.error("Lap performance error:", error);
        }
    }


    // ==========================================
    // 19. PAGINATION ARROW EVENTS
    // ==========================================

    if (lapPrevButton) {

        lapPrevButton.addEventListener("click", () => {

            if (currentLapPage > 1) {

                currentLapPage--;

                renderLapPage();
            }

        });
    }


    if (lapNextButton) {

        lapNextButton.addEventListener("click", () => {

            const totalPages = Math.ceil(
                allLapData.length / LAPS_PER_PAGE
            );

            if (currentLapPage < totalPages) {

                currentLapPage++;

                renderLapPage();
            }

        });
    }


    // ==========================================
    // 20. TYRE COMPOUND COLOURS
    // ==========================================

    function getTyreColour(compound) {

        const colours = {
            SOFT: "#e3262e",
            MEDIUM: "#e7b64c",
            HARD: "#eeeeee",
            INTERMEDIATE: "#43c58a",
            WET: "#3285e8"
        };

        return colours[(compound || "").toUpperCase()] || "#888888";
    }


    // ==========================================
    // 21. RENDER TYRE STRATEGY TIMELINE
    // ==========================================

    function renderTyreTimeline(stints) {

        if (!tyreStintTimeline) return;

        tyreStintTimeline.innerHTML = "";

        const validStints = stints.filter(stint => {

            const start = Number(stint.lap_start);
            const end = Number(stint.lap_end);

            return Number.isFinite(start) &&
                Number.isFinite(end) &&
                start > 0 &&
                end >= start;
        });

        if (validStints.length === 0) {

            tyreStintTimeline.innerHTML = `
                <p class="timeline-empty">
                    No valid lap ranges are available for this session.
                </p>
            `;

            return;
        }

        const maxLap = Math.max(
            ...validStints.map(stint => Number(stint.lap_end))
        );

        // Create one timeline row per stint.
        validStints.forEach(stint => {

            const startLap = Number(stint.lap_start);
            const endLap = Number(stint.lap_end);

            const compound =
                (stint.compound || "UNKNOWN").toUpperCase();

            const colour = getTyreColour(compound);

            const leftPosition =
                ((startLap - 1) / maxLap) * 100;

            const barWidth =
                ((endLap - startLap + 1) / maxLap) * 100;

            const row = document.createElement("div");
            row.className = "tyre-timeline-row";

            const label = document.createElement("div");
            label.className = "tyre-timeline-label";

            label.textContent =
                `STINT ${stint.stint_number ?? "--"}`;

            const track = document.createElement("div");
            track.className = "tyre-timeline-track";

            const bar = document.createElement("div");
            bar.className = "tyre-timeline-bar";

            bar.style.left = `${leftPosition}%`;
            bar.style.width = `${barWidth}%`;
            bar.style.backgroundColor = colour;

            bar.title =
                `${compound}: Lap ${startLap} to Lap ${endLap}`;

            const barText = document.createElement("span");

            barText.textContent =
                `${compound} · ${startLap}-${endLap}`;

            bar.appendChild(barText);
            track.appendChild(bar);

            row.append(label, track);

            tyreStintTimeline.appendChild(row);
        });

        // Lap number scale
        const scale = document.createElement("div");
        scale.className = "tyre-timeline-scale";

        const scaleLabel = document.createElement("span");
        scaleLabel.textContent = "LAP";

        const scaleValues = document.createElement("div");
        scaleValues.className = "tyre-timeline-scale-values";

        const step = Math.max(1, Math.ceil(maxLap / 5));

        const markers = [];

        for (let lap = 1; lap <= maxLap; lap += step) {
            markers.push(lap);
        }

        if (markers[markers.length - 1] !== maxLap) {
            markers.push(maxLap);
        }

        markers.forEach(lap => {

            const marker = document.createElement("span");

            marker.textContent = lap;

            scaleValues.appendChild(marker);
        });

        scale.append(scaleLabel, scaleValues);

        tyreStintTimeline.appendChild(scale);
    }


    // ==========================================
    // 22. LOAD TYRE STINTS
    // ==========================================

    async function loadTyreStints(sessionKey, driverNumber) {

        const requestId = ++tyreStintRequestId;

        if (!tyreStintContent) return;

        if (!sessionKey || !driverNumber) return;

        // Clear previous data.
        tyreStintContent.innerHTML = "";

        if (tyreStintTimeline) {
            tyreStintTimeline.innerHTML = `
                <p class="timeline-empty">
                    Loading tyre strategy timeline...
                </p>
            `;
        }

        if (tyreStintStatus) {
            tyreStintStatus.textContent = "LOADING";
        }

        try {

            const data = await fetchData(
                `/analytics/api/tyre-stints/?session_key=${encodeURIComponent(sessionKey)}&driver_number=${encodeURIComponent(driverNumber)}`
            );

            if (requestId !== tyreStintRequestId) return;

            if (!data.stints || data.stints.length === 0) {
                throw new Error("No recorded tyre stints are available.");
            }

            // Render tyre stint cards.
            data.stints.forEach(stint => {

                const compound =
                    (stint.compound || "UNKNOWN").toUpperCase();

                const colour = getTyreColour(compound);

                const stintCard = document.createElement("article");

                stintCard.className = "tyre-stint-card";

                const details = document.createElement("div");
                details.className = "tyre-stint-details";

                const heading = document.createElement("div");
                heading.className = "tyre-stint-heading";

                const compoundName = document.createElement("strong");

                compoundName.textContent = compound;
                compoundName.style.color = colour;

                const stintNumber = document.createElement("span");

                stintNumber.textContent =
                    `STINT ${stint.stint_number ?? "--"}`;

                heading.append(compoundName, stintNumber);

                const lapRange = document.createElement("p");

                lapRange.textContent =
                    `LAP ${stint.lap_start ?? "--"} – ${stint.lap_end ?? "--"}`;

                const lapCount = document.createElement("p");

                lapCount.textContent =
                    stint.lap_count !== null
                        ? `${stint.lap_count} laps completed`
                        : "Lap count unavailable";

                details.append(heading, lapRange, lapCount);

                const indicator = document.createElement("div");

                indicator.className = "tyre-compound-indicator";
                indicator.style.backgroundColor = colour;

                stintCard.append(indicator, details);

                tyreStintContent.appendChild(stintCard);

            });

            // Render timeline using the same recorded stint data.
            renderTyreTimeline(data.stints);

            if (tyreStintStatus) {
                tyreStintStatus.textContent =
                    `${data.stint_count} STINTS LOADED`;
            }

            console.log("Tyre stint data loaded:", data);

        } catch (error) {

            if (requestId !== tyreStintRequestId) return;

            tyreStintContent.innerHTML = `
                <div class="chart-placeholder-content">
                    <strong>Tyre data unavailable</strong>
                    <p>${error.message}</p>
                </div>
            `;

            if (tyreStintTimeline) {
                tyreStintTimeline.innerHTML = `
                    <p class="timeline-empty">
                        Tyre strategy timeline unavailable.
                    </p>
                `;
            }

            if (tyreStintStatus) {
                tyreStintStatus.textContent = "NO DATA";
            }

            console.error("Tyre stint error:", error);
        }
    }


    // ==========================================
    // 23. WINDOW RESIZE
    // ==========================================

    function refreshTelemetryChart() {

        if (lastTelemetrySamples.length >= 2) {
            drawTelemetryChart(lastTelemetrySamples);
        }
    }


    function refreshTrackMap() {

        if (lastTrackPoints.length >= 2) {
            drawTrackMap(lastTrackPoints);
        }
    }


    window.addEventListener("resize", refreshTelemetryChart);
    window.addEventListener("resize", refreshTrackMap);


    // ==========================================
    // 24. DRIVER SELECTION
    // ==========================================

    driverSelect.addEventListener("change", () => {

        const sessionKey = sessionSelect.value;
        const driverNumber = driverSelect.value;

        if (!driverNumber) return;

        // Load all analytics features.
        loadTelemetry(sessionKey, driverNumber);

        loadTrackMap(sessionKey, driverNumber);

        loadLapPerformance(sessionKey, driverNumber);

        loadTyreStints(sessionKey, driverNumber);

    });


    // ==========================================
    // 25. DROPDOWN EVENT LISTENERS
    // ==========================================

    seasonSelect.addEventListener("change", () => {

        loadMeetings(seasonSelect.value);

    });


    grandPrixSelect.addEventListener("change", () => {

        loadSessions(grandPrixSelect.value);

    });


    sessionSelect.addEventListener("change", () => {

        loadDrivers(sessionSelect.value);

    });


    // ==========================================
    // 26. INITIALIZE ANALYTICS
    // ==========================================

    loadSeasons();

});
