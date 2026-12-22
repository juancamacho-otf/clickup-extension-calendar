export const scheduleTaskInCalendar = async (taskData) => {
    try {
        const settings = await chrome.storage.local.get(['startTime', 'workHours', 'calendarBlockDuration']);
        const startHour = settings.startTime || 8;
        const maxDailyHours = settings.workHours || 8;
        const blockDurationMinutes = settings.calendarBlockDuration || 60;
        const configBlockDurationMs = blockDurationMinutes * 60 * 1000;

        const title = taskData.name;
        const taskLink = taskData.url;
        let remainingMs = taskData.time_estimate || 0;

        if (remainingMs <= 0) throw new Error("The task has no time estimate.");

        const token = await getAuthToken(true);
        let currentDate = new Date();
        currentDate.setHours(startHour, 0, 0, 0);

        if (new Date() > currentDate) {
            const now = new Date();
            if (now.getHours() < startHour + maxDailyHours) {
                currentDate = now;
                currentDate.setMinutes(Math.ceil(currentDate.getMinutes() / 30) * 30, 0, 0);
            } else {
                currentDate.setDate(currentDate.getDate() + 1);
                currentDate.setHours(startHour, 0, 0, 0);
            }
        }

        let daysChecked = 0;
        const MAX_DAYS = 60;
        let busySlots = [];
        let fetchedUntil = new Date(0);

        while (remainingMs > 0 && daysChecked < MAX_DAYS) {
            // Fetch in chunks of 7 days to improve speed
            if (currentDate >= fetchedUntil) {
                const fetchEnd = new Date(currentDate);
                fetchEnd.setDate(fetchEnd.getDate() + 7);
                busySlots = await getBusySlots(token, currentDate, fetchEnd);
                fetchedUntil = fetchEnd;
            }

            // Skip weekends
            if (currentDate.getDay() === 0 || currentDate.getDay() === 6) {
                currentDate.setDate(currentDate.getDate() + 1);
                currentDate.setHours(startHour, 0, 0, 0);
                daysChecked++;
                continue;
            }

            let dayEndTime = new Date(currentDate);
            dayEndTime.setHours(startHour + maxDailyHours, 0, 0, 0);

            while (remainingMs > 0) {
                const currentBlockDuration = Math.min(remainingMs, configBlockDurationMs);
                let slotStart = findFirstFreeSlot(currentDate, dayEndTime, busySlots, currentBlockDuration);

                if (slotStart) {
                    const slotEnd = new Date(slotStart.getTime() + currentBlockDuration);
                    await createCalendarEvent(token, { title, description: `Link: ${taskLink}`, start: slotStart, end: slotEnd });
                    remainingMs -= currentBlockDuration;
                    busySlots.push({ start: slotStart, end: slotEnd });
                    currentDate = new Date(slotEnd);
                } else {
                    break;
                }
            }

            currentDate.setDate(currentDate.getDate() + 1);
            currentDate.setHours(startHour, 0, 0, 0);
            daysChecked++;
        }

        if (remainingMs > 0) throw new Error("Could not find enough free slots in the next 60 days.");
        return { success: true, message: 'Blocks created in calendar' };
    } catch (error) {
        console.error('Calendar error:', error);
        throw error;
    }
};

export const getNextAvailableSlot = async () => {
    const token = await getAuthToken(false);
    if (!token) return null;

    const settings = await chrome.storage.local.get(['startTime', 'workHours', 'calendarBlockDuration']);
    const startHour = settings.startTime || 8;
    const maxDailyHours = settings.workHours || 8;
    const durationMs = (settings.calendarBlockDuration || 60) * 60 * 1000;

    let currentDate = new Date();
    currentDate.setHours(startHour, 0, 0, 0);

    if (new Date() > currentDate) {
        const now = new Date();
        if (now.getHours() < startHour + maxDailyHours) {
            currentDate = now;
            currentDate.setMinutes(Math.ceil(currentDate.getMinutes() / 30) * 30, 0, 0);
        } else {
            currentDate.setDate(currentDate.getDate() + 1);
            currentDate.setHours(startHour, 0, 0, 0);
        }
    }

    const fetchEnd = new Date(currentDate);
    fetchEnd.setDate(fetchEnd.getDate() + 14);
    const busySlots = await getBusySlots(token, currentDate, fetchEnd);

    for (let i = 0; i < 30; i++) {
        if (currentDate.getDay() === 0 || currentDate.getDay() === 6) {
            currentDate.setDate(currentDate.getDate() + 1);
            currentDate.setHours(startHour, 0, 0, 0);
            continue;
        }

        let dayEndTime = new Date(currentDate);
        dayEndTime.setHours(startHour + maxDailyHours, 0, 0, 0);

        const slot = findFirstFreeSlot(currentDate, dayEndTime, busySlots, durationMs);
        if (slot) return slot;

        currentDate.setDate(currentDate.getDate() + 1);
        currentDate.setHours(startHour, 0, 0, 0);
    }
    return null;
};

async function getAuthToken(interactive = false) {
    return new Promise((resolve) => {
        chrome.identity.getAuthToken({ interactive }, resolve);
    });
}

async function createCalendarEvent(token, details) {
    const event = {
        'summary': details.title,
        'description': details.description,
        'start': { 'dateTime': details.start.toISOString() },
        'end': { 'dateTime': details.end.toISOString() },
    };

    await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(event)
    });
}

async function getBusySlots(token, startDate, endDate) {
    try {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        const end = new Date(endDate || startDate);
        if (!endDate) end.setHours(23, 59, 59, 999);

        const resp = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${start.toISOString()}&timeMax=${end.toISOString()}&singleEvents=true`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!resp.ok) return [];

        const data = await resp.json();
        return (data.items || [])
            .filter(i => i.transparency !== 'transparent')
            .map(i => ({
                start: i.start.dateTime ? new Date(i.start.dateTime) : new Date(i.start.date + 'T00:00:00'),
                end: i.end.dateTime ? new Date(i.end.dateTime) : new Date(i.end.date + 'T23:59:59')
            }));
    } catch (error) {
        console.error('Error in getBusySlots:', error);
        return [];
    }
}

function findFirstFreeSlot(dayStart, dayEnd, busySlots, durationMs) {
    let current = new Date(dayStart);
    const interval = 30 * 60 * 1000;

    while (current < dayEnd) {
        const slotEnd = new Date(current.getTime() + durationMs);
        if (slotEnd > dayEnd) break;

        const isBusy = busySlots.some(slot => !(slotEnd <= slot.start || current >= slot.end));
        if (!isBusy) return current;

        current = new Date(current.getTime() + interval);
    }
    return null;
}