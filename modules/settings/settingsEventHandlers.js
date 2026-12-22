import { btnResetAuthAll, inputsOption, themeSelector } from './settingsDomElements.js';
import { handleResetAuthData } from '../authFunctions.js';
import { handlerTheme } from '../utilities/themeSetting.js';
import { connectCalendar, updateCalendarPreview } from './settingsFunctions.js';

// Reset data
btnResetAuthAll.addEventListener('click', handleResetAuthData);

// Manejador del Tema (Dark/Light Mode)
themeSelector.addEventListener('click', (even) => {
    if (!!even.target.classList.contains("clickup-settings__slider")) {
        const input = themeSelector.querySelector("input");

        chrome.storage.local.set({
            darkMode: !input.checked,
        });

        // Aplicar clase al body
        !input.checked
            ? document.body.classList.add("clickup-settings__dark-mode")
            : document.body.classList.remove("clickup-settings__dark-mode");

        handlerTheme(!input.checked);
    }
});

// Notificaciones y Configuración de Horario
inputsOption.forEach(input => {
    input.addEventListener('change', () => {

        // Desactivar/Activar Notificación de Sonido
        if (!!input.classList.contains('clickup-settings__bt-notification')) {
            !!input.checked
                ? chrome.storage.local.set({ offNotification: true })
                : chrome.storage.local.set({ offNotification: false });
        }

        // Desactivar/Activar Notificación Popup
        else if (!!input.classList.contains('clickup-settings__off-popup-notification')) {
            !!input.checked
                ? chrome.storage.local.set({ offPopupNotification: true })
                : chrome.storage.local.set({ offPopupNotification: false });
        }

        /**
         * NUEVA LÓGICA: Guardar configuración de Calendario
         * Detecta el cambio en el input "startTime" agregado en options.html
         */
        else if (input.id === 'startTime') {
            const val = parseInt(input.value);
            chrome.storage.local.set({ startTime: val });
        }
        else if (input.id === 'workHours') {
            const val = parseInt(input.value);
            chrome.storage.local.set({ workHours: val });
        }
        else if (input.id === 'calendarBlockDuration') {
            const val = parseInt(input.value);
            chrome.storage.local.set({ calendarBlockDuration: val });
        }

        // Actualizar preview si es algo de calendario
        if (['startTime', 'workHours', 'calendarBlockDuration'].includes(input.id)) {
            updateCalendarPreview();
        }
    });
});

// Calendar Connect Button
const connectBtn = document.getElementById('connect-calendar');
if (connectBtn) {
    connectBtn.addEventListener('click', connectCalendar);
}