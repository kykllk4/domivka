/* ==========================================================
   Домівка - main.js (ЛР4: DOM, події, форми, LocalStorage, модулі, проміси)
   Головний модуль. Підключається на всіх сторінках:
   <script type="module" src="./js/main.js"></script>
   Кожна частина логіки лежить в окремому модулі в каталозі js/modules.
   ========================================================== */
import { initMenu } from './modules/menu.js';
import { initTheme } from './modules/theme.js';
import { highlightUrgent, appendNote, showCurrentDate, initShowMore } from './modules/dom.js';
import { initNavHover, initFontSizeKeys } from './modules/events.js';
import { initForms } from './modules/forms.js';
import { loadPets } from './modules/pets.js';

document.addEventListener('DOMContentLoaded', async () => {
  initMenu();          // бургер-меню (ЛР3)
  initTheme();         // 3.1 зміна теми + 5. LocalStorage
  appendNote();        // 2.1 новий <p> у кінці <main>
  showCurrentDate();   // 2.2 поточна дата у футері
  initShowMore();      // 2.2 кнопка «Показати більше»
  initNavHover();      // 3.2 підсвітка меню при наведенні
  initFontSizeKeys();  // 3.2 розмір шрифту стрілками вгору / вниз
  initForms();         // 4. обробка submit і валідація форм

  await loadPets();    // 6. каталог тварин із data/pets.json (fetch + async/await)
  highlightUrgent();   // 2.1 зміна стилю .tag--urgent (після того, як картки з'явились)
});
