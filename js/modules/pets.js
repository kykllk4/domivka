/* ---------- 6. Асинхронне завантаження каталогу (fetch, проміси, async/await) ---------- */
const PETS_URL = 'data/pets.json';

// fetch() повертає проміс. Функція async теж повертає проміс,
// а await чекає на результат, не блокуючи сторінку.
export async function getPets() {
  const response = await fetch(PETS_URL);
  if (!response.ok) {
    throw new Error('Сервер відповів зі статусом ' + response.status);
  }
  return response.json();
}

// Створюємо картку тварини з об'єкта, отриманого з JSON.
function createPetCard(pet) {
  const article = document.createElement('article');
  article.className = 'pet-card';

  const tags = pet.tags.map((tag) => `<li class="tag">${tag}</li>`).join('');
  const urgent = pet.urgent ? '<li class="tag tag--urgent">терміново</li>' : '';

  article.innerHTML = `
    <a class="pet-card__link" href="pet.html">
      <div class="pet-card__media">
        <img src="${pet.photo}" alt="${pet.alt}" width="640" height="800" loading="lazy">
      </div>
      <div class="pet-card__body">
        <h2 class="pet-card__name">${pet.name}</h2>
        <p class="pet-card__meta">${pet.kind} · ${pet.sex} · ${pet.age} · ${pet.city}</p>
        <ul class="pet-card__tags">${urgent}${tags}</ul>
      </div>
    </a>`;
  return article;
}

// Завантажує тварин і виводить картки в #pets-grid (лише на сторінці pets.html).
export async function loadPets() {
  const grid = document.getElementById('pets-grid');
  if (!grid) return;

  try {
    const pets = await getPets();
    grid.innerHTML = '';
    pets.forEach((pet) => grid.append(createPetCard(pet)));
  } catch (error) {
    // проміс відхилено: немає мережі, файл не знайдено або сторінку відкрито як file://
    console.error('Не вдалося завантажити тварин:', error);
    grid.innerHTML = '<p class="pets-grid__status">Не вдалося завантажити список тварин. Спробуйте оновити сторінку.</p>';
  }
}
