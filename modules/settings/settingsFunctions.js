import { handlerTheme } from "../utilities/themeSetting.js";
import { userAvatar, userName, userEmail,teamsContainer } from "./settingsDomElements.js";
import { getNextAvailableSlot } from "../utilities/calendarIntegration.js";

export const updateCalendarPreview = async () => {
    const previewContainer = document.getElementById('calendar-preview');
    const previewValue = document.getElementById('next-slot-value');
    if (!previewContainer || !previewValue) return;

    try {
        const nextSlot = await getNextAvailableSlot();
        if (nextSlot) {
            previewContainer.style.display = 'block';
            previewValue.textContent = nextSlot.toLocaleString('en-US', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                hour: '2-digit',
                minute: '2-digit'
            });
        } else {
            previewContainer.style.display = 'block';
            previewValue.textContent = 'No free slots found in the next 7 days.';
        }
    } catch (error) {
        console.error('Preview error:', error);
        previewContainer.style.display = 'none';
    }
};

export const goToSettings = () =>{
    chrome.runtime.openOptionsPage();
}

// Calendar Integration Functions
export const checkCalendarConnection = async () => {
    try {
        const calendarElement = document.getElementById('calendar-connected');
        if (!calendarElement) return;

        const token = await new Promise((resolve, reject) => {
            chrome.identity.getAuthToken({ interactive: false }, (token) => {
                if (chrome.runtime.lastError) {
                    reject(chrome.runtime.lastError);
                } else {
                    resolve(token);
                }
            });
        });
        calendarElement.checked = true;
        console.log('✓ Calendar connected');
        updateCalendarPreview();
    } catch (error) {
        const element = document.getElementById('calendar-connected');
        if (element) element.checked = false;
    }
};

export const connectCalendar = () => {
    chrome.identity.getAuthToken({ interactive: true }, (token) => {
        if (chrome.runtime.lastError) {
            console.error('Calendar error:', chrome.runtime.lastError);
            alert('Error: ' + chrome.runtime.lastError.message);
        } else if (token) {
            checkCalendarConnection();
        }
    });
};

export const renderUserData = (data) =>{
  if( data == {}) return null;

  const {userAvatar : avatar, userEmail : email, userName : name} = data;

  userAvatar.src = avatar ? avatar : './images/avatar.png';
  userName.textContent = name ? name : 'Undefined';
  userEmail.textContent = email ? email : 'Undefined';
}
const createNode = (object) =>{
  const node = document.createElement(object.nodeType);

  if(!!object.class) node.classList.add(object.class);

  if(!!object.url && object.type == 'a') node.href = object.url;

  if(!!object.type && object.nodeType == 'input') node.type = object.type;
  if(!!object.value && object.nodeType == 'input') node.value = object.value;
  if(!!object.name && object.nodeType == 'input') node.name = object.name;

  if(!!object.title) node.title = object.title;

  if(!!object.text) node.textContent = object.text;

  return node;
}

const handlerTeamsOptions = (input) =>{
  const teamId = input.value;
  const name = input.name;
  !!input.checked ? chrome.storage.local.set({[name]:teamId}) : chrome.storage.local.set({[name]:false});
}

export const renderTeamsData = (data) =>{
   data.forEach( team =>{
    const container = createNode({nodeType:"div",class:"clickup-settings__team-container"});

    const label = createNode({nodeType: "label",text: team.name });

    const name = team.name.toLowerCase().replace(/ /g, "-");
    const input = createNode({nodeType: "input",type:"checkbox", value:team.id,name:name });

    // Handler Change
    input.addEventListener("click",()=>{
      handlerTeamsOptions(input);
    });

    container.append(label,input);
    teamsContainer.append(container);
   });
}

export const getUserData = () =>{
    chrome.storage.local.get(["userName", "userEmail", "userAvatar", ""], function (result) {
        if (!Object.keys(result).length) {
          return "without data"
        }
        renderUserData(result);
      });
}

export const handlerOptions = ()=>{
  chrome.storage.local.get([
    "offNotification",
    "offPopupNotification",
    "data-engineering-&-analysis",
    "project-managers",
    "engineers",
    "front-end-dev",
    "back-end-dev",
    "designers",
    "qa",
    "darkMode",
    "startTime",
    "workHours",
    "calendarBlockDuration"
  ], function (result){
    if (!!Object.keys(result).length){
      const optionInputs = document.querySelectorAll('.clickup-settings input, .clickup-settings select');

      optionInputs.forEach(input =>{
        // Sound Notification
        if (!!input.classList.contains('clickup-settings__bt-notification')){
          !!result.offNotification ? input.checked = true : input.checked = false;
        }
        else if(!!input.classList.contains('clickup-settings__switch-input')){
          input.checked = !!result[input.name];
          handlerTheme(!!result[input.name]);
        }
        else if(input.id == 'off-popup-notification'){
          !!result.offPopupNotification ? input.checked = true : input.checked = false;
        }
        else if (input.id === 'startTime') {
          input.value = result.startTime || 8;
        }
        else if (input.id === 'workHours') {
          input.value = result.workHours || 8;
        }
        else if (input.id === 'calendarBlockDuration') {
          input.value = result.calendarBlockDuration || 60;
        }
        else if(input.id !== 'sound-notification'){
          !!result[input.name] ? input.checked = true : input.checked = false;
        }

      });

    }
  });
}