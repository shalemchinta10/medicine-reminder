/*
=========================================================
💊 MEDICINE REMINDER BACKEND
Cloudflare Worker + D1 Database

This version provides:

GET    /api/health
GET    /api/reminders
POST   /api/reminders
PUT    /api/reminders/:id
DELETE /api/reminders/:id
POST   /api/reminders/:id/pause
POST   /api/reminders/:id/resume
POST   /api/reminders/:id/test
GET    /api/history

WhatsApp is NOT connected yet.

The Meta WhatsApp credentials will be added later
as Cloudflare secrets and will NEVER be placed
inside frontend JavaScript.
=========================================================
*/


/* ======================================================
   CONFIGURATION
====================================================== */

const ALLOWED_TIMEZONES = new Set([
    "Asia/Kolkata",
    "Asia/Dubai",
    "Asia/Singapore",
    "Europe/London",
    "Europe/Berlin",
    "America/New_York",
    "America/Los_Angeles",
    "Australia/Sydney",
    "UTC"
]);


const VALID_DAYS = new Set([
    "daily",
    "mon",
    "tue",
    "wed",
    "thu",
    "fri",
    "sat",
    "sun"
]);


/* ======================================================
   CORS
====================================================== */

function getCorsOrigin(request) {

    const origin =
        request.headers.get("Origin");

    /*
    During development we allow:
    - GitHub Pages
    - localhost

    We do NOT allow arbitrary websites.
    */

    if (!origin) {
        return "";
    }


    try {

        const url =
            new URL(origin);


        if (
            url.hostname.endsWith(
                ".github.io"
            )
        ) {

            return origin;

        }


        if (
            url.hostname ===
            "localhost" ||
            url.hostname ===
            "127.0.0.1"
        ) {

            return origin;

        }

    } catch (error) {

        return "";

    }


    return "";

}


function corsHeaders(request) {

    const origin =
        getCorsOrigin(request);


    const headers = {

        "Access-Control-Allow-Methods":
            "GET,POST,PUT,DELETE,OPTIONS",

        "Access-Control-Allow-Headers":
            "Content-Type, X-Device-ID",

        "Access-Control-Max-Age":
            "86400"

    };


    if (origin) {

        headers[
            "Access-Control-Allow-Origin"
        ] = origin;

        headers[
            "Vary"
        ] = "Origin";

    }


    return headers;

}


/* ======================================================
   RESPONSE HELPERS
====================================================== */

function jsonResponse(
    request,
    data,
    status = 200
) {

    const headers =
        corsHeaders(request);


    headers[
        "Content-Type"
    ] =
        "application/json; charset=utf-8";


    return new Response(
        JSON.stringify(
            data
        ),
        {
            status,
            headers
        }
    );

}


function errorResponse(
    request,
    message,
    status = 400
) {

    return jsonResponse(
        request,
        {
            success: false,
            error: message
        },
        status
    );

}


/* ======================================================
   DEVICE ID
====================================================== */

function getOwnerId(request) {

    /*
    The frontend will generate a random
    device ID and send it using:

    X-Device-ID

    This keeps one user's reminders separated
    from another user's reminders.

    Later we can replace this with proper
    user authentication.
    */

    const ownerId =
        request.headers.get(
            "X-Device-ID"
        );


    if (!ownerId) {

        return null;

    }


    /*
    Only accept a reasonable ID length.
    */

    if (
        ownerId.length < 16 ||
        ownerId.length > 128
    ) {

        return null;

    }


    return ownerId;

}


/* ======================================================
   BASIC VALIDATION
====================================================== */

function cleanString(
    value,
    maxLength
) {

    if (
        typeof value !==
        "string"
    ) {

        return "";

    }


    return value
        .trim()
        .slice(
            0,
            maxLength
        );

}


function isValidPhone(
    phone
) {

    if (
        typeof phone !==
        "string"
    ) {

        return false;

    }


    const cleaned =
        phone.replace(
            /[\s()-]/g,
            ""
        );


    return /^\+[1-9]\d{7,14}$/.test(
        cleaned
    );

}


function isValidTime(
    time
) {

    return /^\d{2}:\d{2}$/.test(
        time
    );

}


function isValidDate(
    date
) {

    return /^\d{4}-\d{2}-\d{2}$/.test(
        date
    );

}


function isValidTimezone(
    timezone
) {

    return ALLOWED_TIMEZONES.has(
        timezone
    );

}


function validateRepeatDays(
    days
) {

    if (
        !Array.isArray(days) ||
        days.length === 0
    ) {

        return false;

    }


    if (
        days.includes("daily")
    ) {

        return (
            days.length === 1
        );

    }


    return days.every(
        day =>
            VALID_DAYS.has(day)
    );

}


/* ======================================================
   READ JSON BODY
====================================================== */

async function readJson(
    request
) {

    try {

        return await request.json();

    } catch (error) {

        return null;

    }

}


/* ======================================================
   VALIDATE REMINDER
====================================================== */

function validateReminder(
    data
) {

    if (
        !data ||
        typeof data !==
        "object"
    ) {

        return "Invalid request body.";

    }


    const personName =
        cleanString(
            data.personName,
            80
        );


    const phone =
        cleanString(
            data.phone,
            20
        );


    const medicine =
        cleanString(
            data.medicine,
            120
        );


    const time =
        cleanString(
            data.time,
            5
        );


    const message =
        cleanString(
            data.message,
            500
        );


    const startDate =
        cleanString(
            data.startDate,
            10
        );


    const endDate =
        cleanString(
            data.endDate || "",
            10
        );


    const timezone =
        cleanString(
            data.timezone,
            60
        );


    if (!personName) {

        return "Person name is required.";

    }


    if (!phone) {

        return "WhatsApp number is required.";

    }


    if (!isValidPhone(phone)) {

        return "WhatsApp number must use international format, for example +919876543210.";

    }


    if (!medicine) {

        return "Medicine name is required.";

    }


    if (!time || !isValidTime(time)) {

        return "A valid reminder time is required.";

    }


    const [
        hour,
        minute
    ] =
        time.split(":")
            .map(Number);


    if (
        hour < 0 ||
        hour > 23 ||
        minute < 0 ||
        minute > 59
    ) {

        return "Invalid reminder time.";

    }


    if (!message) {

        return "Reminder message is required.";

    }


    if (!startDate || !isValidDate(startDate)) {

        return "A valid start date is required.";

    }


    if (
        endDate &&
        !isValidDate(endDate)
    ) {

        return "Invalid end date.";

    }


    if (
        endDate &&
        endDate < startDate
    ) {

        return "End date cannot be before start date.";

    }


    if (
        !isValidTimezone(timezone)
    ) {

        return "Unsupported timezone.";

    }


    if (
        !validateRepeatDays(
            data.repeatDays
        )
    ) {

        return "Please select a valid repeat schedule.";

    }


    if (
        data.consent !== true
    ) {

        return "Recipient consent is required.";

    }


    return null;

}


/* ======================================================
   GENERATE ID
====================================================== */

function generateId() {

    return crypto.randomUUID();

}


/* ======================================================
   MAP DATABASE ROW
====================================================== */

function mapReminder(
    row
) {

    return {

        id:
            row.id,

        personName:
            row.person_name,

        relationship:
            row.relationship || "",

        phone:
            row.phone,

        medicine:
            row.medicine,

        dosage:
            row.dosage || "",

        time:
            row.reminder_time,

        message:
            row.message,

        startDate:
            row.start_date,

        endDate:
            row.end_date || "",

        repeatDays:
            safeJsonArray(
                row.repeat_days
            ),

        timezone:
            row.timezone,

        active:
            Boolean(
                row.active
            ),

        paused:
            Boolean(
                row.paused
            ),

        nextRunUtc:
            row.next_run_utc,

        lastAttemptUtc:
            row.last_attempt_utc,

        createdAt:
            row.created_at,

        updatedAt:
            row.updated_at

    };

}


/* ======================================================
   SAFE JSON ARRAY
====================================================== */

function safeJsonArray(
    value
) {

    try {

        const parsed =
            JSON.parse(
                value
            );


        return Array.isArray(
            parsed
        )
            ? parsed
            : [];

    } catch (error) {

        return [];

    }

}


/* ======================================================
   GET REMINDERS
====================================================== */

async function getReminders(
    request,
    env
) {

    const ownerId =
        getOwnerId(request);


    if (!ownerId) {

        return errorResponse(
            request,
            "Missing or invalid device ID.",
            401
        );

    }


    const result =
        await env.DB
            .prepare(
                `
                SELECT *
                FROM reminders
                WHERE owner_id = ?
                ORDER BY reminder_time ASC, created_at DESC
                `
            )
            .bind(
                ownerId
            )
            .all();


    const reminders =
        result.results.map(
            mapReminder
        );


    return jsonResponse(
        request,
        {
            success: true,
            reminders
        }
    );

}


/* ======================================================
   CREATE REMINDER
====================================================== */

async function createReminder(
    request,
    env
) {

    const ownerId =
        getOwnerId(request);


    if (!ownerId) {

        return errorResponse(
            request,
            "Missing or invalid device ID.",
            401
        );

    }


    const data =
        await readJson(
            request
        );


    const validationError =
        validateReminder(
            data
        );


    if (validationError) {

        return errorResponse(
            request,
            validationError
        );

    }


    const id =
        generateId();


    const now =
        new Date()
            .toISOString();


    const relationship =
        cleanString(
            data.relationship || "",
            40
        );


    const dosage =
        cleanString(
            data.dosage || "",
            80
        );


    const repeatDays =
        JSON.stringify(
            data.repeatDays
        );


    await env.DB
        .prepare(
            `
            INSERT INTO reminders (
                id,
                owner_id,
                person_name,
                relationship,
                phone,
                medicine,
                dosage,
                reminder_time,
                message,
                start_date,
                end_date,
                repeat_days,
                timezone,
                active,
                paused,
                next_run_utc,
                last_attempt_utc,
                created_at,
                updated_at
            )
            VALUES (
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                ?, ?, ?, 1, 0, NULL, NULL, ?, ?
            )
            `
        )
        .bind(

            id,

            ownerId,

            cleanString(
                data.personName,
                80
            ),

            relationship,

            cleanString(
                data.phone,
                20
            ),

            cleanString(
                data.medicine,
                120
            ),

            dosage,

            cleanString(
                data.time,
                5
            ),

            cleanString(
                data.message,
                500
            ),

            cleanString(
                data.startDate,
                10
            ),

            cleanString(
                data.endDate || "",
                10
            ) || null,

            repeatDays,

            cleanString(
                data.timezone,
                60
            ),

            now,

            now

        )
        .run();


    return jsonResponse(
        request,
        {
            success: true,
            id
        },
        201
    );

}


/* ======================================================
   UPDATE REMINDER
====================================================== */

async function updateReminder(
    request,
    env,
    id
) {

    const ownerId =
        getOwnerId(request);


    if (!ownerId) {

        return errorResponse(
            request,
            "Missing or invalid device ID.",
            401
        );

    }


    const data =
        await readJson(
            request
        );


    const validationError =
        validateReminder(
            data
        );


    if (validationError) {

        return errorResponse(
            request,
            validationError
        );

    }


    const existing =
        await env.DB
            .prepare(
                `
                SELECT *
                FROM reminders
                WHERE id = ?
                AND owner_id = ?
                LIMIT 1
                `
            )
            .bind(
                id,
                ownerId
            )
            .first();


    if (!existing) {

        return errorResponse(
            request,
            "Reminder not found.",
            404
        );

    }


    const now =
        new Date()
            .toISOString();


    await env.DB
        .prepare(
            `
            UPDATE reminders

            SET
                person_name = ?,
                relationship = ?,
                phone = ?,
                medicine = ?,
                dosage = ?,
                reminder_time = ?,
                message = ?,
                start_date = ?,
                end_date = ?,
                repeat_days = ?,
                timezone = ?,
                updated_at = ?

            WHERE id = ?
            AND owner_id = ?
            `
        )
        .bind(

            cleanString(
                data.personName,
                80
            ),

            cleanString(
                data.relationship || "",
                40
            ),

            cleanString(
                data.phone,
                20
            ),

            cleanString(
                data.medicine,
                120
            ),

            cleanString(
                data.dosage || "",
                80
            ),

            cleanString(
                data.time,
                5
            ),

            cleanString(
                data.message,
                500
            ),

            cleanString(
                data.startDate,
                10
            ),

            cleanString(
                data.endDate || "",
                10
            ) || null,

            JSON.stringify(
                data.repeatDays
            ),

            cleanString(
                data.timezone,
                60
            ),

            now,

            id,

            ownerId

        )
        .run();


    return jsonResponse(
        request,
        {
            success: true
        }
    );

}


/* ======================================================
   DELETE REMINDER
====================================================== */

async function deleteReminder(
    request,
    env,
    id
) {

    const ownerId =
        getOwnerId(request);


    if (!ownerId) {

        return errorResponse(
            request,
            "Missing or invalid device ID.",
            401
        );

    }


    const result =
        await env.DB
            .prepare(
                `
                DELETE FROM reminders
                WHERE id = ?
                AND owner_id = ?
                `
            )
            .bind(
                id,
                ownerId
            )
            .run();


    if (
        result.meta &&
        result.meta.changes === 0
    ) {

        return errorResponse(
            request,
            "Reminder not found.",
            404
        );

    }


    return jsonResponse(
        request,
        {
            success: true
        }
    );

}


/* ======================================================
   PAUSE / RESUME
====================================================== */

async function setReminderStatus(
    request,
    env,
    id,
    paused
) {

    const ownerId =
        getOwnerId(request);


    if (!ownerId) {

        return errorResponse(
            request,
            "Missing or invalid device ID.",
            401
        );

    }


    const now =
        new Date()
            .toISOString();


    const result =
        await env.DB
            .prepare(
                `
                UPDATE reminders

                SET
                    paused = ?,
                    active = ?,
                    updated_at = ?

                WHERE id = ?
                AND owner_id = ?
                `
            )
            .bind(

                paused ? 1 : 0,

                paused ? 0 : 1,

                now,

                id,

                ownerId

            )
            .run();


    if (
        result.meta &&
        result.meta.changes === 0
    ) {

        return errorResponse(
            request,
            "Reminder not found.",
            404
        );

    }


    return jsonResponse(
        request,
        {
            success: true,
            paused
        }
    );

}


/* ======================================================
   TEST REMINDER
====================================================== */

async function testReminder(
    request,
    env,
    id
) {

    const ownerId =
        getOwnerId(request);


    if (!ownerId) {

        return errorResponse(
            request,
            "Missing or invalid device ID.",
            401
        );

    }


    const reminder =
        await env.DB
            .prepare(
                `
                SELECT *
                FROM reminders
                WHERE id = ?
                AND owner_id = ?
                LIMIT 1
                `
            )
            .bind(
                id,
                ownerId
            )
            .first();


    if (!reminder) {

        return errorResponse(
            request,
            "Reminder not found.",
            404
        );

    }


    const historyId =
        generateId();


    const now =
        new Date()
            .toISOString();


    /*
    IMPORTANT:

    We are NOT calling WhatsApp yet.

    This simply records that a test was requested.

    Later this endpoint will call Meta's
    WhatsApp Cloud API.
    */


    await env.DB
        .prepare(
            `
            INSERT INTO reminder_history (
                id,
                reminder_id,
                owner_id,
                scheduled_for,
                sent_at,
                status,
                meta_message_id,
                error_text,
                created_at
            )
            VALUES (
                ?, ?, ?, ?, ?, ?, ?, ?, ?
            )
            `
        )
        .bind(

            historyId,

            reminder.id,

            ownerId,

            now,

            now,

            "test",

            null,

            null,

            now

        )
        .run();


    return jsonResponse(
        request,
        {
            success: true,

            status: "test",

            message:
                "Test recorded. WhatsApp will be connected in the next step."

        }
    );

}


/* ======================================================
   HISTORY
====================================================== */

async function getHistory(
    request,
    env
) {

    const ownerId =
        getOwnerId(request);


    if (!ownerId) {

        return errorResponse(
            request,
            "Missing or invalid device ID.",
            401
        );

    }


    const result =
        await env.DB
            .prepare(
                `
                SELECT
                    h.*,
                    r.person_name,
                    r.medicine

                FROM reminder_history h

                LEFT JOIN reminders r
                    ON r.id = h.reminder_id

                WHERE h.owner_id = ?

                ORDER BY h.created_at DESC

                LIMIT 100
                `
            )
            .bind(
                ownerId
            )
            .all();


    return jsonResponse(
        request,
        {
            success: true,
            history:
                result.results
        }
    );

}


/* ======================================================
   HEALTH CHECK
====================================================== */

async function healthCheck(
    request,
    env
) {

    try {

        const result =
            await env.DB
                .prepare(
                    "SELECT 1 AS ok"
                )
                .first();


        return jsonResponse(
            request,
            {
                success: true,

                service:
                    "medicine-reminder-api",

                database:
                    result &&
                    result.ok === 1
                        ? "connected"
                        : "unknown",

                time:
                    new Date()
                        .toISOString()
            }
        );

    } catch (error) {

        console.error(
            "Health check error:",
            error
        );


        return errorResponse(
            request,
            "Database connection failed.",
            500
        );

    }

}


/* ======================================================
   ROUTER
====================================================== */

async function handleRequest(
    request,
    env
) {

    const url =
        new URL(
            request.url
        );


    const pathname =
        url.pathname;


    const method =
        request.method;


    /* ----------------------------------------------
       HEALTH
    ---------------------------------------------- */

    if (
        pathname ===
        "/api/health" &&
        method ===
        "GET"
    ) {

        return healthCheck(
            request,
            env
        );

    }


    /* ----------------------------------------------
       GET REMINDERS
    ---------------------------------------------- */

    if (
        pathname ===
        "/api/reminders" &&
        method ===
        "GET"
    ) {

        return getReminders(
            request,
            env
        );

    }


    /* ----------------------------------------------
       CREATE REMINDER
    ---------------------------------------------- */

    if (
        pathname ===
        "/api/reminders" &&
        method ===
        "POST"
    ) {

        return createReminder(
            request,
            env
        );

    }


    /* ----------------------------------------------
       HISTORY
    ---------------------------------------------- */

    if (
        pathname ===
        "/api/history" &&
        method ===
        "GET"
    ) {

        return getHistory(
            request,
            env
        );

    }


    /* ----------------------------------------------
       REMINDER ID ROUTES
    ---------------------------------------------- */

    const reminderMatch =
        pathname.match(
            /^\/api\/reminders\/([^/]+)(?:\/([^/]+))?$/
        );


    if (reminderMatch) {

        const id =
            decodeURIComponent(
                reminderMatch[1]
            );


        const action =
            reminderMatch[2] || "";


        /* UPDATE */

        if (
            !action &&
            method ===
            "PUT"
        ) {

            return updateReminder(
                request,
                env,
                id
            );

        }


        /* DELETE */

        if (
            !action &&
            method ===
            "DELETE"
        ) {

            return deleteReminder(
                request,
                env,
                id
            );

        }


        /* PAUSE */

        if (
            action ===
            "pause" &&
            method ===
            "POST"
        ) {

            return setReminderStatus(
                request,
                env,
                id,
                true
            );

        }


        /* RESUME */

        if (
            action ===
            "resume" &&
            method ===
            "POST"
        ) {

            return setReminderStatus(
                request,
                env,
                id,
                false
            );

        }


        /* TEST */

        if (
            action ===
            "test" &&
            method ===
            "POST"
        ) {

            return testReminder(
                request,
                env,
                id
            );

        }

    }


    return errorResponse(
        request,
        "Endpoint not found.",
        404
    );

}


/* ======================================================
   WORKER
====================================================== */

export default {

    async fetch(
        request,
        env,
        ctx
    ) {

        /*
        Handle browser CORS preflight.
        */

        if (
            request.method ===
            "OPTIONS"
        ) {

            return new Response(
                null,
                {
                    status: 204,
                    headers:
                        corsHeaders(
                            request
                        )
                }
            );

        }


        try {

            return await handleRequest(
                request,
                env
            );

        } catch (error) {

            console.error(
                "Worker error:",
                error
            );


            return errorResponse(
                request,
                "Internal server error.",
                500
            );

        }

    }

};
