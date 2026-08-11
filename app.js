```javascript
/*
=========================================================
💊 MEDICINE REMINDER
Frontend application

CURRENT VERSION:
- Works directly in the browser
- Saves reminders using localStorage
- Add reminder
- Edit reminder
- Delete reminder
- Pause / Resume
- Test reminder preview
- Reminder history
- Multiple people
- Multiple medicines

LATER:
This frontend will be connected to our secure backend.
The backend will handle:
- Database
- Scheduler
- WhatsApp Cloud API
- API credentials
=========================================================
*/


/* ======================================================
   STORAGE
====================================================== */

const STORAGE_KEY = "medicine_reminders_v1";

const HISTORY_KEY = "medicine_reminder_history_v1";


/* ======================================================
   ELEMENTS
====================================================== */

const form =
    document.getElementById("reminder-form");

const editingId =
    document.getElementById("editing-id");

const remindersContainer =
    document.getElementById("reminders");

const historyContainer =
    document.getElementById("history");

const formTitle =
    document.getElementById("form-title");

const saveButton =
    document.getElementById("save-btn");

const cancelEditButton =
    document.getElementById("cancel-edit");

const refreshButton =
    document.getElementById("refresh-btn");

const historyRefreshButton =
    document.getElementById("history-refresh");

const formStatus =
    document.getElementById("form-status");

const dailyCheckbox =
    document.getElementById("daily");

const weekdayCheckboxes =
    document.querySelectorAll(".weekday");

const reminderTime =
    document.getElementById("reminderTime");

const messageInput =
    document.getElementById("message");

const startDateInput =
    document.getElementById("startDate");

const endDateInput =
    document.getElementById("endDate");

const timezoneInput =
    document.getElementById("timezone");


/* ======================================================
   INITIALIZATION
====================================================== */

document.addEventListener(
    "DOMContentLoaded",
    function () {

        setDefaultDate();

        setDefaultTimezone();

        setupScheduleControls();

        setupMessageSuggestions();

        loadReminders();

        loadHistory();

    }
);


/* ======================================================
   DATE
====================================================== */

function getTodayDate() {

    const now =
        new Date();

    const year =
        now.getFullYear();

    const month =
        String(
            now.getMonth() + 1
        ).padStart(2, "0");

    const day =
        String(
            now.getDate()
        ).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


function setDefaultDate() {

    if (!startDateInput.value) {

        startDateInput.value =
            getTodayDate();

    }

}


/* ======================================================
   TIMEZONE
====================================================== */

function setDefaultTimezone() {

    try {

        const browserTimezone =
            Intl.DateTimeFormat()
                .resolvedOptions()
                .timeZone;

        const optionExists =
            Array.from(
                timezoneInput.options
            ).some(
                option =>
                    option.value ===
                    browserTimezone
            );

        if (optionExists) {

            timezoneInput.value =
                browserTimezone;

        }

    } catch (error) {

        timezoneInput.value =
            "Asia/Kolkata";

    }

}


/* ======================================================
   SCHEDULE CONTROLS
====================================================== */

function setupScheduleControls() {

    dailyCheckbox.addEventListener(
        "change",
        function () {

            if (dailyCheckbox.checked) {

                weekdayCheckboxes.forEach(
                    checkbox => {

                        checkbox.checked =
                            false;

                        checkbox.disabled =
                            true;

                    }
                );

            } else {

                weekdayCheckboxes.forEach(
                    checkbox => {

                        checkbox.disabled =
                            false;

                    }
                );

            }

        }
    );


    weekdayCheckboxes.forEach(
        checkbox => {

            checkbox.addEventListener(
                "change",
                function () {

                    const selected =
                        Array.from(
                            weekdayCheckboxes
                        ).some(
                            item =>
                                item.checked
                        );

                    if (selected) {

                        dailyCheckbox.checked =
                            false;

                        dailyCheckbox.disabled =
                            true;

                    } else {

                        dailyCheckbox.disabled =
                            false;

                    }

                }
            );

        }
    );


    weekdayCheckboxes.forEach(
        checkbox => {

            checkbox.disabled =
                true;

        }
    );

}


/* ======================================================
   MESSAGE SUGGESTIONS
====================================================== */

function setupMessageSuggestions() {

    reminderTime.addEventListener(
        "change",
        function () {

            const currentMessage =
                messageInput.value.trim();

            const defaultMessages = [

                "Good morning ❤️ Have you taken your medicine?",

                "Hey ❤️ It's medicine time! Have you taken your medicine?",

                "Before you sleep 🌙 Have you taken your medicine? ❤️"

            ];


            if (
                currentMessage === "" ||
                defaultMessages.includes(
                    currentMessage
                )
            ) {

                messageInput.value =
                    getDefaultMessage(
                        reminderTime.value
                    );

            }

        }
    );

}


function getDefaultMessage(time) {

    if (!time) {

        return "Good morning ❤️ Have you taken your medicine?";

    }


    const hour =
        Number(
            time.split(":")[0]
        );


    if (hour < 11) {

        return "Good morning ❤️ Have you taken your medicine?";

    }


    if (hour < 18) {

        return "Hey ❤️ It's medicine time! Have you taken your medicine?";

    }


    return "Before you sleep 🌙 Have you taken your medicine? ❤️";

}


/* ======================================================
   GET REMINDERS
====================================================== */

function getReminders() {

    try {

        const saved =
            localStorage.getItem(
                STORAGE_KEY
            );

        if (!saved) {

            return [];

        }


        const reminders =
            JSON.parse(saved);


        if (!Array.isArray(reminders)) {

            return [];

        }


        return reminders;

    } catch (error) {

        console.error(
            "Could not load reminders:",
            error
        );

        return [];

    }

}


/* ======================================================
   SAVE REMINDERS
====================================================== */

function saveReminders(reminders) {

    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(reminders)
    );

}


/* ======================================================
   GET HISTORY
====================================================== */

function getHistory() {

    try {

        const saved =
            localStorage.getItem(
                HISTORY_KEY
            );

        if (!saved) {

            return [];

        }


        const history =
            JSON.parse(saved);


        if (!Array.isArray(history)) {

            return [];

        }


        return history;

    } catch (error) {

        return [];

    }

}


/* ======================================================
   SAVE HISTORY
====================================================== */

function saveHistory(history) {

    localStorage.setItem(
        HISTORY_KEY,
        JSON.stringify(history)
    );

}


/* ======================================================
   FORM SUBMISSION
====================================================== */

form.addEventListener(
    "submit",
    function (event) {

        event.preventDefault();


        clearStatus();


        const data =
            getFormData();


        if (!validateForm(data)) {

            return;

        }


        const reminders =
            getReminders();


        const id =
            editingId.value;


        if (id) {

            updateReminder(
                reminders,
                id,
                data
            );

        } else {

            createReminder(
                reminders,
                data
            );

        }

    }
);


/* ======================================================
   READ FORM
====================================================== */

function getFormData() {

    const personName =
        document
            .getElementById("personName")
            .value
            .trim();


    const relationship =
        document
            .getElementById("relationship")
            .value
            .trim();


    const phone =
        document
            .getElementById("phone")
            .value
            .trim();


    const medicine =
        document
            .getElementById("medicine")
            .value
            .trim();


    const dosage =
        document
            .getElementById("dosage")
            .value
            .trim();


    const time =
        reminderTime.value;


    const message =
        messageInput.value.trim();


    const startDate =
        startDateInput.value;


    const endDate =
        endDateInput.value;


    const timezone =
        timezoneInput.value;


    const consent =
        document
            .getElementById("consent")
            .checked;


    const repeatDays =
        getRepeatDays();


    return {

        personName,

        relationship,

        phone,

        medicine,

        dosage,

        time,

        message,

        startDate,

        endDate,

        timezone,

        consent,

        repeatDays

    };

}


/* ======================================================
   REPEAT DAYS
====================================================== */

function getRepeatDays() {

    if (dailyCheckbox.checked) {

        return [
            "daily"
        ];

    }


    const selected =
        Array.from(
            weekdayCheckboxes
        )
        .filter(
            checkbox =>
                checkbox.checked
        )
        .map(
            checkbox =>
                checkbox.value
        );


    return selected;

}


/* ======================================================
   VALIDATION
====================================================== */

function validateForm(data) {

    if (!data.personName) {

        showError(
            "Please enter the person's name."
        );

        return false;

    }


    if (!data.phone) {

        showError(
            "Please enter the WhatsApp number."
        );

        return false;

    }


    if (!isValidPhone(data.phone)) {

        showError(
            "Please enter the WhatsApp number in international format, for example +919876543210."
        );

        return false;

    }


    if (!data.medicine) {

        showError(
            "Please enter the medicine name."
        );

        return false;

    }


    if (!data.time) {

        showError(
            "Please select a reminder time."
        );

        return false;

    }


    if (!data.message) {

        showError(
            "Please enter a reminder message."
        );

        return false;

    }


    if (!data.startDate) {

        showError(
            "Please select a start date."
        );

        return false;

    }


    if (
        data.endDate &&
        data.endDate < data.startDate
    ) {

        showError(
            "End date cannot be before the start date."
        );

        return false;

    }


    if (
        !data.repeatDays ||
        data.repeatDays.length === 0
    ) {

        showError(
            "Please select a repeat schedule."
        );

        return false;

    }


    if (!data.consent) {

        showError(
            "Please confirm that you have permission to send reminders to this person."
        );

        return false;

    }


    return true;

}


/* ======================================================
   PHONE VALIDATION
====================================================== */

function isValidPhone(phone) {

    const cleaned =
        phone.replace(
            /[\s()-]/g,
            ""
        );


    return /^\+[1-9]\d{7,14}$/.test(
        cleaned
    );

}


/* ======================================================
   CREATE REMINDER
====================================================== */

function createReminder(
    reminders,
    data
) {

    const reminder = {

        id:
            generateId(),

        personName:
            data.personName,

        relationship:
            data.relationship,

        phone:
            data.phone,

        medicine:
            data.medicine,

        dosage:
            data.dosage,

        time:
            data.time,

        message:
            data.message,

        startDate:
            data.startDate,

        endDate:
            data.endDate,

        timezone:
            data.timezone,

        repeatDays:
            data.repeatDays,

        active:
            true,

        createdAt:
            new Date().toISOString(),

        updatedAt:
            new Date().toISOString()

    };


    reminders.push(
        reminder
    );


    saveReminders(
        reminders
    );


    showSuccess(
        "Reminder saved successfully ❤️"
    );


    resetForm();


    loadReminders();

}


/* ======================================================
   UPDATE REMINDER
====================================================== */

function updateReminder(
    reminders,
    id,
    data
) {

    const index =
        reminders.findIndex(
            reminder =>
                reminder.id === id
        );


    if (index === -1) {

        showError(
            "Reminder could not be found."
        );

        return;

    }


    const existing =
        reminders[index];


    reminders[index] = {

        ...existing,

        personName:
            data.personName,

        relationship:
            data.relationship,

        phone:
            data.phone,

        medicine:
            data.medicine,

        dosage:
            data.dosage,

        time:
            data.time,

        message:
            data.message,

        startDate:
            data.startDate,

        endDate:
            data.endDate,

        timezone:
            data.timezone,

        repeatDays:
            data.repeatDays,

        updatedAt:
            new Date().toISOString()

    };


    saveReminders(
        reminders
    );


    showSuccess(
        "Reminder updated successfully ❤️"
    );


    resetForm();


    loadReminders();

}


/* ======================================================
   GENERATE ID
====================================================== */

function generateId() {

    if (
        typeof crypto !==
        "undefined" &&
        crypto.randomUUID
    ) {

        return crypto.randomUUID();

    }


    return (
        Date.now().toString(36) +
        Math.random()
            .toString(36)
            .substring(2)
    );

}


/* ======================================================
   LOAD REMINDERS
====================================================== */

function loadReminders() {

    const reminders =
        getReminders();


    if (reminders.length === 0) {

        remindersContainer.innerHTML = `

            <div class="empty">

                💊 No reminders yet.

                <br>

                Add your first medicine reminder above ❤️

            </div>

        `;

        return;

    }


    remindersContainer.innerHTML =
        reminders
            .map(
                reminder =>
                    createReminderHTML(
                        reminder
                    )
            )
            .join("");

}


/* ======================================================
   CREATE REMINDER HTML
====================================================== */

function createReminderHTML(
    reminder
) {

    const statusClass =
        reminder.active
            ? "active"
            : "paused";


    const statusText =
        reminder.active
            ? "🟢 Active"
            : "⏸ Paused";


    const repeatText =
        formatRepeatDays(
            reminder.repeatDays
        );


    return `

        <article class="reminder">

            <div class="reminder-main">

                <div class="reminder-name">

                    ${escapeHTML(
                        reminder.personName
                    )}

                    ${
                        reminder.relationship
                            ? `
                                <span class="meta">
                                    (${escapeHTML(
                                        reminder.relationship
                                    )})
                                </span>
                            `
                            : ""
                    }

                </div>


                <div class="reminder-medicine">

                    💊
                    ${escapeHTML(
                        reminder.medicine
                    )}

                    ${
                        reminder.dosage
                            ? `
                                ·
                                ${escapeHTML(
                                    reminder.dosage
                                )}
                            `
                            : ""
                    }

                </div>


                <div class="meta">

                    ⏰
                    ${escapeHTML(
                        formatTime(
                            reminder.time
                        )
                    )}

                    ·

                    ${escapeHTML(
                        repeatText
                    )}

                </div>


                <div class="meta">

                    📱
                    ${escapeHTML(
                        maskPhone(
                            reminder.phone
                        )
                    )}

                </div>


                <div class="badge ${statusClass}">

                    ${statusText}

                </div>

            </div>


            <div class="reminder-actions">

                <button
                    class="secondary"
                    onclick="editReminder('${reminder.id}')"
                >
                    Edit
                </button>


                <button
                    class="secondary"
                    onclick="testReminder('${reminder.id}')"
                >
                    Test
                </button>


                <button
                    class="${
                        reminder.active
                            ? "warning"
                            : "primary"
                    }"
                    onclick="
                        toggleReminder(
                            '${reminder.id}'
                        )
                    "
                >

                    ${
                        reminder.active
                            ? "Pause"
                            : "Resume"
                    }

                </button>


                <button
                    class="danger"
                    onclick="
                        deleteReminder(
                            '${reminder.id}'
                        )
                    "
                >
                    Delete
                </button>

            </div>

        </article>

    `;

}


/* ======================================================
   FORMAT TIME
====================================================== */

function formatTime(
    time
) {

    if (!time) {

        return "";

    }


    const [
        hours,
        minutes
    ] =
        time.split(":");


    const hour =
        Number(hours);


    const suffix =
        hour >= 12
            ? "PM"
            : "AM";


    const displayHour =
        hour % 12 || 12;


    return `${displayHour}:${minutes} ${suffix}`;

}


/* ======================================================
   FORMAT REPEAT
====================================================== */

function formatRepeatDays(
    days
) {

    if (
        !days ||
        days.includes("daily")
    ) {

        return "Every day";

    }


    const names = {

        mon: "Mon",

        tue: "Tue",

        wed: "Wed",

        thu: "Thu",

        fri: "Fri",

        sat: "Sat",

        sun: "Sun"

    };


    return days
        .map(
            day =>
                names[day] ||
                day
        )
        .join(", ");

}


/* ======================================================
   MASK PHONE
====================================================== */

function maskPhone(
    phone
) {

    if (!phone) {

        return "";

    }


    const length =
        phone.length;


    if (length <= 8) {

        return "••••";

    }


    return (
        phone.substring(
            0,
            4
        ) +
        "••••••" +
        phone.substring(
            length - 4
        )
    );

}


/* ======================================================
   EDIT REMINDER
====================================================== */

window.editReminder =
    function (id) {

        const reminders =
            getReminders();


        const reminder =
            reminders.find(
                item =>
                    item.id === id
            );


        if (!reminder) {

            alert(
                "Reminder not found."
            );

            return;

        }


        editingId.value =
            reminder.id;


        document
            .getElementById("personName")
            .value =
                reminder.personName;


        document
            .getElementById("relationship")
            .value =
                reminder.relationship || "";


        document
            .getElementById("phone")
            .value =
                reminder.phone;


        document
            .getElementById("medicine")
            .value =
                reminder.medicine;


        document
            .getElementById("dosage")
            .value =
                reminder.dosage || "";


        reminderTime.value =
            reminder.time;


        messageInput.value =
            reminder.message;


        startDateInput.value =
            reminder.startDate;


        endDateInput.value =
            reminder.endDate || "";


        timezoneInput.value =
            reminder.timezone;


        document
            .getElementById("consent")
            .checked =
                true;


        setupRepeatForEdit(
            reminder.repeatDays
        );


        formTitle.textContent =
            "Edit reminder";


        saveButton.textContent =
            "Update reminder";


        cancelEditButton.classList.remove(
            "hidden"
        );


        window.scrollTo({

            top: 0,

            behavior: "smooth"

        });

    };


/* ======================================================
   SET REPEAT FOR EDIT
====================================================== */

function setupRepeatForEdit(
    repeatDays
) {

    if (
        repeatDays.includes("daily")
    ) {

        dailyCheckbox.checked =
            true;

        dailyCheckbox.disabled =
            false;


        weekdayCheckboxes.forEach(
            checkbox => {

                checkbox.checked =
                    false;

                checkbox.disabled =
                    true;

            }
        );

        return;

    }


    dailyCheckbox.checked =
        false;

    dailyCheckbox.disabled =
        true;


    weekdayCheckboxes.forEach(
        checkbox => {

            checkbox.disabled =
                false;

            checkbox.checked =
                repeatDays.includes(
                    checkbox.value
                );

        }
    );

}


/* ======================================================
   PAUSE / RESUME
====================================================== */

window.toggleReminder =
    function (id) {

        const reminders =
            getReminders();


        const reminder =
            reminders.find(
                item =>
                    item.id === id
            );


        if (!reminder) {

            return;

        }


        reminder.active =
            !reminder.active;


        reminder.updatedAt =
            new Date().toISOString();


        saveReminders(
            reminders
        );


        loadReminders();


        showSuccess(
            reminder.active
                ? "Reminder resumed."
                : "Reminder paused."
        );

    };


/* ======================================================
   DELETE
====================================================== */

window.deleteReminder =
    function (id) {

        const confirmed =
            confirm(
                "Are you sure you want to delete this reminder?"
            );


        if (!confirmed) {

            return;

        }


        const reminders =
            getReminders();


        const filtered =
            reminders.filter(
                reminder =>
                    reminder.id !== id
            );


        saveReminders(
            filtered
        );


        loadReminders();


        loadHistory();


        showSuccess(
            "Reminder deleted."
        );

    };


/* ======================================================
   TEST REMINDER
====================================================== */

window.testReminder =
    function (id) {

        const reminders =
            getReminders();


        const reminder =
            reminders.find(
                item =>
                    item.id === id
            );


        if (!reminder) {

            return;

        }


        /*
        IMPORTANT:

        This does NOT send WhatsApp yet.

        We are only testing the reminder
        in the browser.

        Later this button will call:

        Cloudflare Worker
              ↓
        Meta WhatsApp Cloud API
              ↓
        WhatsApp
        */


        const message =

            `💊 Medicine Reminder\n\n` +

            `Person: ${
                reminder.personName
            }\n` +

            `Medicine: ${
                reminder.medicine
            }\n` +

            `${
                reminder.dosage
                    ? "Dosage: " +
                      reminder.dosage +
                      "\n"
                    : ""
            }` +

            `Time: ${
                formatTime(
                    reminder.time
                )
            }\n\n` +

            `${reminder.message}`;


        alert(
            message
        );


        addHistory({

            reminderId:
                reminder.id,

            personName:
                reminder.personName,

            medicine:
                reminder.medicine,

            scheduledFor:
                new Date()
                    .toISOString(),

            status:
                "test",

            sentAt:
                new Date()
                    .toISOString(),

            error:
                ""

        });


        loadHistory();

    };


/* ======================================================
   HISTORY
====================================================== */

function addHistory(
    item
) {

    const history =
        getHistory();


    history.unshift({

        id:
            generateId(),

        ...item

    });


    /*
    Keep only latest 100
    history entries.
    */

    const limited =
        history.slice(
            0,
            100
        );


    saveHistory(
        limited
    );

}


function loadHistory() {

    const history =
        getHistory();


    if (history.length === 0) {

        historyContainer.innerHTML = `

            <div class="empty">

                🕘 No reminder history yet.

            </div>

        `;

        return;

    }


    historyContainer.innerHTML = `

        <table>

            <thead>

                <tr>

                    <th>
                        Person
                    </th>

                    <th>
                        Medicine
                    </th>

                    <th>
                        Scheduled
                    </th>

                    <th>
                        Status
                    </th>

                    <th>
                        Time
                    </th>

                </tr>

            </thead>


            <tbody>

                ${
                    history
                        .map(
                            item => `

                                <tr>

                                    <td>
                                        ${escapeHTML(
                                            item.personName
                                        )}
                                    </td>


                                    <td>
                                        ${escapeHTML(
                                            item.medicine
                                        )}
                                    </td>


                                    <td>
                                        ${escapeHTML(
                                            formatDateTime(
                                                item.scheduledFor
                                            )
                                        )}
                                    </td>


                                    <td>

                                        <span
                                            class="${
                                                item.status ===
                                                "sent"
                                                    ? "sent"
                                                    : item.status ===
                                                      "failed"
                                                    ? "failed"
                                                    : ""
                                            }"
                                        >

                                            ${
                                                item.status ===
                                                "test"
                                                    ? "🧪 Test"
                                                    : item.status ===
                                                      "sent"
                                                    ? "✓ Sent"
                                                    : "✕ Failed"
                                            }

                                        </span>

                                    </td>


                                    <td>
                                        ${escapeHTML(
                                            formatDateTime(
                                                item.sentAt
                                            )
                                        )}
                                    </td>

                                </tr>

                            `
                        )
                        .join("")
                }

            </tbody>

        </table>

    `;

}


/* ======================================================
   FORMAT DATE/TIME
====================================================== */

function formatDateTime(
    value
) {

    if (!value) {

        return "-";

    }


    try {

        return new Date(
            value
        ).toLocaleString();

    } catch {

        return value;

    }

}


/* ======================================================
   RESET FORM
====================================================== */

function resetForm() {

    form.reset();


    editingId.value =
        "";


    formTitle.textContent =
        "Create a reminder";


    saveButton.textContent =
        "Save reminder";


    cancelEditButton.classList.add(
        "hidden"
    );


    dailyCheckbox.checked =
        true;


    dailyCheckbox.disabled =
        false;


    weekdayCheckboxes.forEach(
        checkbox => {

            checkbox.checked =
                false;

            checkbox.disabled =
                true;

        }
    );


    startDateInput.value =
        getTodayDate();


    setDefaultTimezone();


    reminderTime.value =
        "09:00";


    messageInput.value =
        "Good morning ❤️ Have you taken your medicine?";


    clearStatus();

}


/* ======================================================
   CANCEL EDIT
====================================================== */

cancelEditButton.addEventListener(
    "click",
    function () {

        resetForm();

    }
);


/* ======================================================
   REFRESH BUTTONS
====================================================== */

refreshButton.addEventListener(
    "click",
    function () {

        loadReminders();

    }
);


historyRefreshButton.addEventListener(
    "click",
    function () {

        loadHistory();

    }
);


/* ======================================================
   STATUS
====================================================== */

function showSuccess(
    message
) {

    formStatus.textContent =
        message;

    formStatus.className =
        "status ok";


    setTimeout(
        function () {

            clearStatus();

        },
        4000
    );

}


function showError(
    message
) {

    formStatus.textContent =
        message;

    formStatus.className =
        "status error";

}


function clearStatus() {

    formStatus.textContent =
        "";

    formStatus.className =
        "status";

}


/* ======================================================
   ESCAPE HTML
====================================================== */

function escapeHTML(
    value
) {

    return String(
        value || ""
    )
    .replace(
        /&/g,
        "&amp;"
    )
    .replace(
        /</g,
        "&lt;"
    )
    .replace(
        />/g,
        "&gt;"
    )
    .replace(
        /"/g,
        "&quot;"
    )
    .replace(
        /'/g,
        "&#039;"
    );

}
```

