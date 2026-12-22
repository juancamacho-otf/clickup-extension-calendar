import { tasksContainer, task, countTasksContainer, implementorSpinner, goSettings } from "./domElements.js";
import { orderTasks, tasksCounter, taskAlert } from "./typeMessages.js";
// Utilities
import { copyComment } from "./utilities/copyComment.js";
import { dateFormat } from "./utilities/dateFormat.js";
import { convertToTimeFormat } from "./utilities/timeFormat.js";
import { formatText } from "./utilities/formatText.js";
import { getCustomField } from "./utilities/customField.js";
import { openTask } from "./utilities/openTask.js";
import { getDataFromObject } from "./utilities/getData.js";
import { handlerCounterTask } from "./utilities/counterTasks.js";
import { taskAlerts } from "./utilities/taskAlerts.js";
import { detectCurrentUrl } from "./detectCurrentUrl.js";
// Nueva utilidad de calendario
import { scheduleTaskInCalendar } from "./utilities/calendarIntegration.js";

function taskTemplate(data, clonedCard, fieldData, fieldPm) {
    // --- NUEVO: BOTÓN DE CALENDARIO ---
    const actionsContainer = clonedCard.querySelector(".clickup-extension__task-head-icon");

    const calendarBtn = document.createElement("i");
    calendarBtn.className = "fa-solid fa-calendar-check fa-lg"; // Icono de agenda
    calendarBtn.style.marginRight = "12px";
    calendarBtn.style.cursor = "pointer";
    calendarBtn.style.color = "var(--blue)";
    calendarBtn.title = "Agendar en Google Calendar";

    calendarBtn.addEventListener("click", async (e) => {
        e.stopPropagation(); // Evita que se abra el acordeón al hacer clic
        calendarBtn.classList.add("fa-beat");

        try {
            await scheduleTaskInCalendar(data);
            Swal.fire({
                title: "Task Scheduled!",
                text: "The blocks have been created in your calendar based on the time estimate.",
                icon: "success",
                confirmButtonColor: "var(--blue)"
            });
        } catch (error) {
            Swal.fire("Error", error.message, "error");
        } finally {
            calendarBtn.classList.remove("fa-beat");
        }
    });

    // Insertar el botón antes del icono de abrir tarea
    actionsContainer.prepend(calendarBtn);

    // --- LÓGICA DE ALERTAS EXISTENTE ---
    if (!!taskAlerts(data, fieldData).count) {
        const dataAlert = taskAlerts(data, fieldData);
        let descripion = "";
        let index = 1;
        for (const key in dataAlert) {
            if (key !== 'count') descripion += `<p>${index++}. ${taskAlert[key]}</p><br>`;
        }
        const alertContainer = document.createElement("div");
        alertContainer.classList.add('task-alert--container');

        const alertDescription = document.createElement("div");
        alertDescription.classList.add('task-alert--description');
        alertDescription.innerHTML = descripion;

        const count = document.createElement("p");
        count.textContent = dataAlert.count;

        alertContainer.append(alertDescription, count);
        clonedCard.prepend(alertContainer);
    }

    // --- RESTO DE LA PLANTILLA ---
    const openTaskBtn = clonedCard.querySelector(".clickup-extension__open-task");
    openTaskBtn.addEventListener("click", (event) => {
        openTask(event.target);
    });

    const copyTextBtn = clonedCard.querySelectorAll(".clickup-extension--copy-comment");
    copyComment(copyTextBtn, data, fieldData, fieldPm);

    const taskStatus = data.status.status.toLowerCase().replace(/ /g, "-");
    clonedCard.style.border = `solid 2px ${data.status.color}`;
    clonedCard.classList.add('clickup-extension--status-' + taskStatus);
    clonedCard.style.order = orderTasks[taskStatus];

    tasksCounter['all-tasks']++;
    tasksCounter[taskStatus] ? tasksCounter[taskStatus]++ : tasksCounter[taskStatus] = 1;

    clonedCard.dataset.taskUrl = data.url;
    clonedCard.dataset.taskId = data.id;

    const assignedByImg = clonedCard.querySelector(".clickup-extension__img-asignBy");
    const pmImageUrl = fieldPm.length && !!fieldPm[0].profilePicture ? fieldPm[0].profilePicture : "./images/avatar.png";
    const pmName = fieldPm.length && !!fieldPm[0].username ? fieldPm[0].username : "Undefined";
    assignedByImg.src = pmImageUrl;
    assignedByImg.alt = pmName;
    clonedCard.querySelector(".clickup-extension__asignBy").textContent = pmName;

    const taskName = clonedCard.querySelector(".clickup-extension__task-name");
    taskName.href = data.url;
    taskName.textContent = data.name.slice(0, 55) + " ...";
    taskName.target = '_blank';
    taskName.title = "Go to Task";

    const fullTaskName = clonedCard.querySelector(".clickup-extension__full-task-name");
    fullTaskName.textContent = data.name;

    fieldData ? clonedCard.querySelector(".clickup-extension__qa-name").textContent = getDataFromObject(fieldData, 'username') : 'Unassigned';
    clonedCard.querySelector(".clickup-extension__points").textContent = data.points ? data.points : 'Unassigned';
    clonedCard.querySelector(".clickup-extension__task-status").textContent = data.status.status;
    clonedCard.querySelector(".clickup-extension__client-name").textContent = `${data.project.name} | ${data.list.name}`;
    clonedCard.querySelector(".clickup-extension__created-date").textContent = dateFormat(data.date_created, 'large');
    clonedCard.querySelector(".clickup-extension--status").style.color = data.status.color;
    clonedCard.querySelector(".clickup-extension__due-date").textContent = dateFormat(data.due_date, 'month-day');
    clonedCard.querySelector(".clickup-extension__tracked").textContent = convertToTimeFormat(data.time_spent, 'h');
    clonedCard.querySelector(".clickup-extension__estimated").textContent = convertToTimeFormat(data.time_estimate, 'h');
    clonedCard.querySelector(".clickup-extension__task-descripion").innerHTML = formatText(data.description);
}

export function handleTasks(tasks) {
    implementorSpinner.classList.add('hide');
    goSettings.classList.add('active');
    if (!!tasks.length) {
        document.querySelector('.clickup-extension__counter-tasks.to-implementor').classList.add('ready');
        tasksContainer.innerHTML = "";
        tasks.forEach((data) => {
            const clonedCard = task.cloneNode(true);
            const customField = getCustomField(data.custom_fields, 'qa');
            const customFieldPm = getCustomField(data.custom_fields, 'Consultant');
            taskTemplate(data, clonedCard, customField, customFieldPm);
            tasksContainer.appendChild(clonedCard);
        });
        const allTasks = '.clickup-extension__tasks-container.to-implementor .clickup-extension__task';
        const activeTab = '.clickup-extension__counter-tasks.to-implementor .clickup-extension__count-task.active--tab';
        handlerCounterTask(tasksCounter, countTasksContainer, allTasks, activeTab);
        detectCurrentUrl({ allTasks });
    } else {
        tasksContainer.innerHTML = "<h2 style='text-align:center'>You don't have any tasks assigned</h2>";
    }
}