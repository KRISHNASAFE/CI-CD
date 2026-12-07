const bookForm = document.getElementById('bookForm');
const bookList = document.getElementById('bookList');
const bookCount = document.getElementById('bookCount');
const searchInput = document.getElementById('searchInput');
const statusToast = document.getElementById('statusToast');

let allBooks = [];

document.addEventListener('DOMContentLoaded', fetchBooks);

function showToast(message, type = 'success') {
    statusToast.textContent = message;
    statusToast.className = `toast ${type}`;
    setTimeout(() => {
        statusToast.className = 'toast hidden';
    }, 3500);
}

async function fetchBooks() {
    try {
        const response = await fetch('/api/books');
        if (!response.ok) throw new Error('Failed to fetch books from server.');
        allBooks = await response.json();
        renderBooks(allBooks);
    } catch (error) {
        bookList.innerHTML = `<tr><td colspan="4" class="empty-state">Could not connect to API: ${error.message}</td></tr>`;
    }
}

function getCategoryClass(type) {
    if (type === 'Computer Programming') return 'tag-programming';
    if (type === 'Cooking') return 'tag-cooking';
    return 'tag-fiction';
}

function renderBooks(books) {
    bookCount.textContent = `${books.length} ${books.length === 1 ? 'Book' : 'Books'}`;

    if (books.length === 0) {
        bookList.innerHTML = '<tr><td colspan="4" class="empty-state">No books found. Add your first book above!</td></tr>';
        return;
    }

    bookList.innerHTML = books.map((book) => `
        <tr>
            <td><strong>${escapeHTML(book.name)}</strong></td>
            <td>${escapeHTML(book.author)}</td>
            <td><span class="tag ${getCategoryClass(book.type)}">${escapeHTML(book.type)}</span></td>
            <td class="text-right">
                <button class="btn-delete" onclick="deleteBook(${book.id})">Delete</button>
            </td>
        </tr>
    `).join('');
}

bookForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('bookName').value.trim();
    const author = document.getElementById('bookAuthor').value.trim();
    const type = document.querySelector('input[name="bookType"]:checked').value;

    try {
        const response = await fetch('/api/books', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, author, type }),
        });

        const data = await response.json();

        if (!response.ok) {
            showToast(data.error || 'Failed to add book.', 'error');
            return;
        }

        bookForm.reset();
        showToast(`"${data.name}" added to library!`, 'success');
        fetchBooks();
    } catch (error) {
        showToast('Network error while saving book.', 'error');
    }
});

async function deleteBook(id) {
    try {
        const response = await fetch(`/api/books/${id}`, { method: 'DELETE' });
        if (response.ok) {
            showToast('Book removed.', 'success');
            fetchBooks();
        }
    } catch (error) {
        showToast('Failed to delete book.', 'error');
    }
}

searchInput.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase();
    const filtered = allBooks.filter(
        (b) => b.name.toLowerCase().includes(query) || b.author.toLowerCase().includes(query)
    );
    renderBooks(filtered);
});

function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

