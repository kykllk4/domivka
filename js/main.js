/* ==========================================================
   Домівка - main.js (ЛР4: DOM, події, форми, LocalStorage, модулі)
   Головний модуль. Підключається на всіх сторінках:
   <script type="module" src="./js/main.js"></script>
   Кожна частина логіки лежить в окремому модулі в каталозі js/modules.
   Робота з сервером (вхід, каталог, кабінет) - у файлах api.js і account.js.
   ========================================================== */
import { initMenu } from './modules/menu.js';
import { initTheme } from './modules/theme.js';
import { highlightUrgent, appendNote, showCurrentDate, initShowMore } from './modules/dom.js';
import { initNavHover, initFontSizeKeys } from './modules/events.js';
import { initForms } from './modules/forms.js';

// api.js малює картки тварин із сервера і після цього викликає highlightUrgent()
window.highlightUrgent = highlightUrgent;

document.addEventListener('DOMContentLoaded', () => {
  initMenu();          // бургер-меню (ЛР3)
  initTheme();         // 3.1 зміна теми + 5. LocalStorage
  highlightUrgent();   // 2.1 зміна стилю елементів .tag--urgent
  appendNote();        // 2.1 новий <p> у кінці <main>
  showCurrentDate();   // 2.2 поточна дата у футері
  initShowMore();      // 2.2 кнопка «Показати більше»
  initNavHover();      // 3.2 підсвітка меню при наведенні
  initFontSizeKeys();  // 3.2 розмір шрифту стрілками вгору / вниз
  initForms();         // 4. обробка submit і валідація форм
});
