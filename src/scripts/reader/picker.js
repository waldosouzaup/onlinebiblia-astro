import { filterBooks, parseReference } from '../../lib/reference.js';

export function referencePath(base, { book, chapter, verse }) {
  return `${base}/${book.slug}/${chapter}/${verse ? `#verse-${verse}` : ''}`;
}

export function initPicker({ root, signal, strings, data, sheets, nav }) {
  const dialog = root.querySelector('[data-sheet="picker"]');
  const find = (selector) => dialog.querySelector(selector);
  const form = find('[data-picker-form]');
  const input = find('[data-picker-input]');
  const title = find('[data-picker-title]');
  const back = find('[data-picker-back]');
  const filter = find('[data-picker-filter]');
  const booksList = find('[data-picker-books]');
  const chapterList = find('[data-picker-chapters]');
  const goto = find('[data-picker-goto]');
  const message = find('[data-picker-msg]');
  const desktop = window.matchMedia('(min-width: 760px)');
  const current = data.books.find((book) => book.slug === data.bookSlug);
  let testament = 'all';
  let stage = 'books';
  let chosen = current;

  const item = (child) => {
    const li = document.createElement('li');
    li.append(child);
    return li;
  };

  function renderBooks(books) {
    booksList.replaceChildren(
      ...books.map((book) => {
        const button = document.createElement('button');
        button.type = 'button';
        // Não usar data-book: a raiz do leitor já tem esse atributo.
        button.dataset.pickerBook = book.slug;
        button.textContent = book.name;
        if (book === current) button.setAttribute('aria-current', 'true');
        return item(button);
      }),
    );
  }

  function renderChapters(book) {
    chapterList.replaceChildren(
      ...book.verses.map((_, index) => {
        const chapter = index + 1;
        const anchor = document.createElement('a');
        anchor.href = referencePath(data.base, { book, chapter });
        anchor.textContent = String(chapter);
        anchor.setAttribute('aria-label', `${book.name} ${chapter}`);
        if (book === current && chapter === data.chapter) anchor.setAttribute('aria-current', 'page');
        return item(anchor);
      }),
    );
  }

  function show(next, book = chosen) {
    stage = next;
    chosen = book;
    const onChapters = stage === 'chapters';
    title.textContent = onChapters ? book.name : strings.pickerTitle;
    back.hidden = !onChapters;
    filter.hidden = onChapters;
    booksList.hidden = onChapters;
    chapterList.hidden = !onChapters;
    if (onChapters) {
      goto.hidden = true;
      message.hidden = true;
      renderChapters(book);
    } else {
      update();
    }
    dialog.querySelector('.rd-sheet-body').scrollTop = 0;
  }

  function update() {
    const reference = parseReference(input.value, data.books);
    const books = filterBooks(data.books, input.value, reference ? 'all' : testament);
    renderBooks(books);

    const valid = reference && !reference.problem;
    goto.hidden = !valid;
    if (valid) {
      const verse = reference.verse ? `:${reference.verse}` : '';
      goto.textContent = strings.goTo(`${reference.book.name} ${reference.chapter}${verse}`);
      goto.href = referencePath(data.base, reference);
    }

    let note = '';
    if (reference?.problem) {
      const { type, max } = reference.problem;
      note =
        type === 'chapter'
          ? strings.chapterLimit(reference.book.name, max)
          : strings.verseLimit(reference.book.name, reference.chapter, max);
    } else if (!books.length) {
      note = strings.noBooks;
    }
    message.textContent = note;
    message.hidden = !note;
  }

  function travel(url) {
    sheets.close(dialog, { instant: true });
    nav.go(url, 'jump');
  }

  function open(nextStage, opener, { search = false } = {}) {
    input.value = '';
    testament = 'all';
    for (const button of filter.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.filter === 'all'));
    }
    show(nextStage, current);
    sheets.open(dialog, opener);
    if (search || desktop.matches) input.focus({ preventScroll: true });
    if (nextStage === 'chapters') {
      chapterList.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    } else {
      booksList.querySelector('[aria-current]')?.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
  }

  root.addEventListener(
    'click',
    (event) => {
      const trigger = event.target.closest('[data-open-picker]');
      if (trigger) open(trigger.dataset.openPicker, trigger);
    },
    { signal },
  );

  dialog.addEventListener(
    'click',
    (event) => {
      const bookButton = event.target.closest('[data-picker-book]');
      if (bookButton) {
        show('chapters', data.books.find((book) => book.slug === bookButton.dataset.pickerBook));
        return;
      }
      const filterButton = event.target.closest('[data-filter]');
      if (filterButton) {
        testament = filterButton.dataset.filter;
        for (const button of filter.querySelectorAll('button')) {
          button.setAttribute('aria-pressed', String(button === filterButton));
        }
        update();
        return;
      }
      const anchor = event.target.closest('a[href]');
      // Cliques com modificador continuam abrindo nova aba.
      if (anchor && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
        event.preventDefault();
        travel(anchor.href);
      }
    },
    { signal },
  );

  back.addEventListener('click', () => show('books'), { signal });

  input.addEventListener(
    'input',
    () => {
      if (stage !== 'books') show('books');
      else update();
    },
    { signal },
  );

  form.addEventListener(
    'submit',
    (event) => {
      event.preventDefault();
      const reference = parseReference(input.value, data.books);
      if (reference) {
        if (!reference.problem) travel(referencePath(data.base, reference));
        return;
      }
      const [first] = filterBooks(data.books, input.value, testament);
      if (first && input.value.trim()) show('chapters', first);
    },
    { signal },
  );

  return { open };
}
