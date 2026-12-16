import { getSupabase } from '../supabase.js';
import { $, notify } from './admin-ui.js';

const STORAGE_KEY = 'portfolioAdminNotificationStateV1';
const POLL_INTERVAL = 60000;

let timer = null;
let ready = false;
let visibilityListenerAdded = false;

const countryNames = new Intl.DisplayNames(['en'], {
    type: 'region'
});

function countryLabel(code) {
    try {
        return code
            ? countryNames.of(code)
            : 'Unknown location';
    } catch {
        return code || 'Unknown location';
    }
}

function readState() {
    try {
        return JSON.parse(
            localStorage.getItem(STORAGE_KEY) || '{}'
        );
    } catch {
        return {};
    }
}

function writeState(state) {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(state)
    );
}

function setStatus(message) {
    const element = $('#notificationState');

    if (element) {
        element.textContent = message;
    }
}


// UPDATE NOTIFICATION BUTTON
function updateButton() {

    const button = $('#notificationButton');
    if (!button) return;

    const enabled =
        'Notification' in window &&
        Notification.permission === 'granted';

    const denied =
        'Notification' in window &&
        Notification.permission === 'denied';

    button.classList.toggle('primary', enabled);

    button.textContent = enabled
        ? 'Notifications enabled'
        : denied
            ? 'Notifications blocked'
            : 'Enable notifications';

    button.disabled = denied;

    button.setAttribute(
        'aria-pressed',
        String(enabled)
    );

    // No separate "Notifications off" text when enabled.
    setStatus(
        enabled
            ? ''
            : denied
                ? 'Notifications are blocked in browser settings.'
                : 'Notifications off'
    );
}


// DISPLAY NOTIFICATION
async function announce(title, body, tag) {

    if (!('Notification' in window)) return;

    if (Notification.permission !== 'granted') return;

    try {

        // Use a registered service worker when available.
        if ('serviceWorker' in navigator) {

            const registration =
                await navigator.serviceWorker.getRegistration();

            if (registration?.showNotification) {

                await registration.showNotification(title, {
                    body,
                    tag,
                    icon: 'images/admin-icon-192.png',
                    badge: 'images/admin-icon-192.png'
                });

                return;
            }
        }

        // Fallback for browsers without a registered service worker.
        new Notification(title, {
            body,
            tag,
            icon: 'images/admin-icon-192.png'
        });

    } catch (error) {

        console.warn(
            'Could not display notification:',
            error
        );

    }
}


// FETCH RECENT MESSAGES AND VISITS
async function getSnapshot(db) {

    const [messages, visits] = await Promise.all([

        db.from('messages')
            .select('id,created_at,sender_name')
            .order('created_at', { ascending: false })
            .limit(100),

        db.from('page_visits')
            .select('id,country,visited_at')
            .order('id', { ascending: false })
            .limit(1000)

    ]);

    if (messages.error) {
        throw messages.error;
    }

    if (visits.error) {
        throw visits.error;
    }

    return {
        messages: messages.data || [],
        visits: visits.data || []
    };
}


// CHECK FOR NEW ACTIVITY
async function checkNotifications() {

    if (document.visibilityState === 'hidden') {
        return;
    }

    try {

        const db = await getSupabase();

        const data = await getSnapshot(db);

        const state = readState();


        // GET TOTAL VISIT COUNT
        const totalResult = await db
            .from('page_visits')
            .select('id', {
                count: 'exact',
                head: true
            });

        if (totalResult.error) {
            throw totalResult.error;
        }

        const totalVisits = totalResult.count || 0;


        // GET COUNTRIES ALREADY SEEN
        const countries = new Set(
            data.visits
                .map(visit => visit.country)
                .filter(Boolean)
        );


        // FIRST RUN: SAVE EXISTING RECORDS WITHOUT ALERTS
        if (!ready || !state.initialized) {

            state.initialized = true;

            state.messageIds = data.messages.map(
                message => message.id
            );

            state.visitIds = data.visits.map(
                visit => visit.id
            );

            state.countries = [...countries];

            state.lastMilestone =
                Math.floor(totalVisits / 10) * 10;

            writeState(state);

            ready = true;

            return;
        }


        // NEW MESSAGE NOTIFICATIONS
        const knownMessages = new Set(
            state.messageIds || []
        );

        const newMessages = data.messages.filter(
            message => !knownMessages.has(message.id)
        );

        for (const message of newMessages) {

            await announce(
                'New portfolio message',

                `Message from ${message.sender_name || 'a visitor'}. Open your admin inbox.`,

                `message-${message.id}`
            );

        }


        // NEW LOCATION NOTIFICATIONS
        const knownVisits = new Set(
            state.visitIds || []
        );

        const newVisits = data.visits.filter(
            visit => !knownVisits.has(visit.id)
        );

        const knownCountries = new Set(
            state.countries || []
        );

        for (const visit of newVisits) {

            if (
                visit.country &&
                !knownCountries.has(visit.country)
            ) {

                knownCountries.add(visit.country);

                await announce(
                    'New visitor location',

                    `A visitor from ${countryLabel(visit.country)} visited your portfolio.`,

                    `location-${visit.country}`
                );

            }

        }


        // ALERT AT EVERY ADDITIONAL 10 VISITS
        const currentMilestone =
            Math.floor(totalVisits / 10) * 10;

        const previousMilestone =
            state.lastMilestone || 0;

        if (currentMilestone > previousMilestone) {

            await announce(
                'Portfolio traffic update',

                `Your portfolio has reached ${currentMilestone} visits.`,

                `visits-${currentMilestone}`
            );

            state.lastMilestone = currentMilestone;

        }


        // UPDATE SAVED STATE
        state.messageIds = data.messages.map(
            message => message.id
        );

        state.visitIds = data.visits.map(
            visit => visit.id
        );

        state.countries = [...knownCountries];

        writeState(state);

    } catch (error) {

        console.error(
            'Notification check failed:',
            error
        );

        setStatus('Could not check notifications.');

    }
}


// START PERIODIC CHECKING
function startPolling() {

    if (timer) return;

    timer = setInterval(
        checkNotifications,
        POLL_INTERVAL
    );

    if (!visibilityListenerAdded) {

        document.addEventListener(
            'visibilitychange',
            () => {

                if (
                    document.visibilityState === 'visible'
                ) {
                    checkNotifications();
                }

            }
        );

        visibilityListenerAdded = true;
    }
}


// INITIALIZE NOTIFICATIONS
export async function initNotifications() {

    const button = $('#notificationButton');

    if (!button) return;


    // CHECK BROWSER SUPPORT
    if (!('Notification' in window)) {

        button.disabled = true;

        button.textContent =
            'Notifications unsupported';

        setStatus('This browser does not support notifications.');

        return;
    }


    // SHOW CURRENT PERMISSION STATUS
    updateButton();


    // ENABLE NOTIFICATIONS
    button.addEventListener('click', async () => {

        if (Notification.permission === 'granted') {

            updateButton();

            notify('Notifications are already enabled.');

            return;
        }

        if (Notification.permission === 'denied') {

            updateButton();

            notify(
                'Allow notifications in your browser settings.'
            );

            return;
        }

        try {

            const permission =
                await Notification.requestPermission();

            updateButton();

            if (permission === 'granted') {

                ready = false;

                // Save the current records as the baseline.
                // Existing messages will not trigger old alerts.
                await checkNotifications();

                startPolling();

                notify('Admin notifications enabled.');

            } else {

                notify(
                    'Notification permission was not granted.'
                );

            }

        } catch (error) {

            console.error(
                'Notification permission error:',
                error
            );

            notify('Could not enable notifications.');

        }

    });


    // ALREADY ENABLED ON PAGE LOAD
    if (Notification.permission === 'granted') {

        await checkNotifications();

        startPolling();

    }

}