/**
 * Sage Notes — Logic Controller
 * Offline-first, LocalStorage persistent note-taker.
 */

// Application State
const state = {
    notes: [],
    activeNoteId: null,
    filterText: '',
    filterCategory: 'all',
    isPreviewMode: false,
    autoSaveTimeout: null
};

// Default Notes to populate on first load
const DEFAULT_NOTES = [
    {
        id: 'default-welcome',
        title: 'Welcome to Sage Notes 🌿',
        content: `# Welcome to Sage Notes 🌿\n\nSage Notes is a local-first, distraction-free note-taking application designed with a serene, minimalist aesthetic. All your data is saved securely on your device inside \`localStorage\`.\n\n## Key Features\n\n- **Markdown Support:** Toggle the **Preview** mode in the toolbar to see your formatting rendered in real-time.\n- **Auto-Save:** Your notes are automatically saved as you type, so you never lose an idea.\n- **Categorization:** Classify notes using category tags: *Personal*, *Work*, *Ideas*, and *Journal*.\n- **Search & Filters:** Instantly search through note titles and body content, or filter by category chips.\n- **Backup & Restore:** Use the **Backup** (Export) and **Restore** (Import) buttons in the sidebar footer to download a JSON file of your notes or restore them later.\n\n## Markdown Cheat Sheet\n\nHere is a quick reference for writing notes in markdown:\n\n- Use \`#\` for large titles, \`##\` for subheadings.\n- Use \`**bold**\` or \`*italics*\` for emphasis.\n- Use \`-\` for bullet lists.\n- Write code blocks by wrapping code inside three backticks (\`\`\`).\n- Write inline code using a single backtick \`like this\`.\n- Create links using \`[Google](https://google.com)\` syntax.\n\n*Have fun writing!*`,
        category: 'Ideas',
        updatedAt: Date.now()
    }
];

// DOM Elements
const elements = {
    appContainer: document.querySelector('.app-container'),
    notesList: document.getElementById('notes-list'),
    notesCount: document.getElementById('notes-count'),
    searchInput: document.getElementById('search-input'),
    categoryChips: document.getElementById('category-chips'),
    newNoteBtn: document.getElementById('new-note-btn'),
    emptyNewNoteBtn: document.getElementById('empty-new-note-btn'),
    exportBtn: document.getElementById('export-btn'),
    importFile: document.getElementById('import-file'),
    
    emptyWorkspace: document.getElementById('empty-workspace'),
    activeNoteView: document.getElementById('active-note-view'),
    
    noteCategorySelect: document.getElementById('note-category-select'),
    noteStats: document.getElementById('note-stats'),
    saveStatus: document.getElementById('save-status'),
    previewToggleBtn: document.getElementById('preview-toggle-btn'),
    previewToggleText: document.getElementById('preview-toggle-text'),
    saveNoteBtn: document.getElementById('save-note-btn'),
    deleteNoteBtn: document.getElementById('delete-note-btn'),
    mobileBackBtn: document.getElementById('mobile-back-btn'),
    
    noteTitleInput: document.getElementById('note-title-input'),
    noteContentEditor: document.getElementById('note-content-editor'),
    noteTextarea: document.getElementById('note-textarea'),
    noteContentPreview: document.getElementById('note-content-preview'),
    toastContainer: document.getElementById('toast-container')
};

// ----------------------------------------------------
// 1. Initialisation & Storage
// ----------------------------------------------------

function init() {
    loadNotesFromStorage();
    setupEventListeners();
    renderNotesList();
    updateNotesCount();
    
    // Periodically update relative times in the sidebar list (every 30 seconds)
    setInterval(updateSidebarTimes, 30000);
}

function loadNotesFromStorage() {
    try {
        const stored = localStorage.getItem('sage_notes_data');
        if (stored) {
            state.notes = JSON.parse(stored);
        } else {
            state.notes = [...DEFAULT_NOTES];
            saveNotesToStorage();
        }
    } catch (e) {
        showToast('Error loading saved notes. LocalStorage might be disabled.', 'error');
        state.notes = [...DEFAULT_NOTES];
    }
}

function saveNotesToStorage() {
    try {
        localStorage.setItem('sage_notes_data', JSON.stringify(state.notes));
    } catch (e) {
        showToast('Error saving notes to storage.', 'error');
    }
}

// ----------------------------------------------------
// 2. Rendering Sidebar & Workspace
// ----------------------------------------------------

function renderNotesList() {
    elements.notesList.innerHTML = '';
    
    const filteredNotes = getFilteredNotes();
    
    if (filteredNotes.length === 0) {
        elements.notesList.innerHTML = `
            <div class="notes-empty-state">
                <p>No notes found matching filters.</p>
            </div>
        `;
        return;
    }
    
    filteredNotes.forEach(note => {
        const isActive = note.id === state.activeNoteId;
        const plainText = stripMarkdown(note.content || '');
        const snippet = plainText ? plainText.substring(0, 60) + (plainText.length > 60 ? '...' : '') : 'Empty note';
        const dateStr = formatRelativeTime(note.updatedAt);
        const catClass = `cat-${note.category.toLowerCase()}`;
        
        const noteEl = document.createElement('div');
        noteEl.className = `note-item ${isActive ? 'active' : ''}`;
        noteEl.dataset.id = note.id;
        
        noteEl.innerHTML = `
            <div class="note-item-header">
                <h3 class="note-item-title">${escapeHTML(note.title || 'Untitled Note')}</h3>
                <span class="note-item-category ${catClass}">${note.category}</span>
            </div>
            <p class="note-item-snippet">${escapeHTML(snippet)}</p>
            <div class="note-item-footer">
                <span class="note-item-date" data-time="${note.updatedAt}">${dateStr}</span>
                <button class="note-item-delete-quick" data-id="${note.id}" title="Delete immediately">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    </svg>
                </button>
            </div>
        `;
        
        // Selection click
        noteEl.addEventListener('click', (e) => {
            // Ignore click if user clicked quick delete button
            if (e.target.closest('.note-item-delete-quick')) return;
            selectNote(note.id);
        });
        
        // Quick delete click
        const deleteQuickBtn = noteEl.querySelector('.note-item-delete-quick');
        deleteQuickBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (confirm('Are you sure you want to delete this note?')) {
                deleteNote(note.id);
            }
        });
        
        elements.notesList.appendChild(noteEl);
    });
}

function updateNotesCount() {
    const total = state.notes.length;
    elements.notesCount.textContent = total;
}

function updateSidebarTimes() {
    const timeElements = elements.notesList.querySelectorAll('.note-item-date');
    timeElements.forEach(el => {
        const timestamp = parseInt(el.dataset.time, 10);
        if (timestamp) {
            el.textContent = formatRelativeTime(timestamp);
        }
    });
}

function getFilteredNotes() {
    // Sort notes: most recently updated first
    const sorted = [...state.notes].sort((a, b) => b.updatedAt - a.updatedAt);
    
    return sorted.filter(note => {
        // Category Filter
        const matchesCategory = state.filterCategory === 'all' || 
                               note.category.toLowerCase() === state.filterCategory.toLowerCase();
                               
        // Text search (checks title & body)
        const query = state.filterText.toLowerCase().trim();
        const matchesText = !query || 
                            (note.title && note.title.toLowerCase().includes(query)) ||
                            (note.content && note.content.toLowerCase().includes(query));
                            
        return matchesCategory && matchesText;
    });
}

// ----------------------------------------------------
// 3. Note State Actions (CRUD)
// ----------------------------------------------------

function createNewNote() {
    const newNote = {
        id: Date.now().toString(),
        title: '',
        content: '',
        category: state.filterCategory !== 'all' ? state.filterCategory : 'Personal',
        updatedAt: Date.now()
    };
    
    state.notes.push(newNote);
    saveNotesToStorage();
    updateNotesCount();
    
    // Select immediately and render
    selectNote(newNote.id);
    renderNotesList();
    
    // Focus title
    setTimeout(() => {
        elements.noteTitleInput.focus();
    }, 50);
    
    showToast('New note created', 'success');
}

function selectNote(id) {
    state.activeNoteId = id;
    const note = state.notes.find(n => n.id === id);
    
    if (!note) {
        state.activeNoteId = null;
        elements.activeNoteView.classList.add('hidden');
        elements.emptyWorkspace.classList.remove('hidden');
        elements.appContainer.classList.remove('show-note');
        return;
    }
    
    // Populate elements
    elements.noteTitleInput.value = note.title || '';
    elements.noteTextarea.value = note.content || '';
    elements.noteCategorySelect.value = note.category;
    
    // Reset preview mode on select to edit mode for premium workflow
    setPreviewMode(false);
    
    // Update counters
    updateStats(note.content || '');
    updateSaveStatusText(true); // Saved state
    
    // Render view
    elements.emptyWorkspace.classList.add('hidden');
    elements.activeNoteView.classList.remove('hidden');
    
    // Mobile slide workspace view
    elements.appContainer.classList.add('show-note');
    
    // Refresh Sidebar active classes
    const noteItems = elements.notesList.querySelectorAll('.note-item');
    noteItems.forEach(item => {
        if (item.dataset.id === id) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });
}

function deleteNote(id) {
    const noteIndex = state.notes.findIndex(n => n.id === id);
    if (noteIndex === -1) return;
    
    state.notes.splice(noteIndex, 1);
    saveNotesToStorage();
    updateNotesCount();
    
    if (state.activeNoteId === id) {
        state.activeNoteId = null;
        elements.activeNoteView.classList.add('hidden');
        elements.emptyWorkspace.classList.remove('hidden');
        elements.appContainer.classList.remove('show-note');
    }
    
    renderNotesList();
    showToast('Note deleted successfully', 'success');
}

function handleContentChange() {
    if (!state.activeNoteId) return;
    
    updateSaveStatusText(false); // Unsaved state
    updateStats(elements.noteTextarea.value);
    
    // Clear existing debounce timeout
    if (state.autoSaveTimeout) {
        clearTimeout(state.autoSaveTimeout);
    }
    
    // Set auto save timeout (debounced after 800ms of typing inactivity)
    state.autoSaveTimeout = setTimeout(() => {
        triggerAutoSave();
    }, 800);
}

function triggerAutoSave() {
    if (!state.activeNoteId) return;
    
    const note = state.notes.find(n => n.id === state.activeNoteId);
    if (note) {
        note.title = elements.noteTitleInput.value;
        note.content = elements.noteTextarea.value;
        note.category = elements.noteCategorySelect.value;
        note.updatedAt = Date.now();
        
        saveNotesToStorage();
        updateSaveStatusText(true);
        
        // Re-render only times and titles in the list to avoid list flashing / layout shift
        const activeItem = elements.notesList.querySelector(`.note-item[data-id="${note.id}"]`);
        if (activeItem) {
            const titleEl = activeItem.querySelector('.note-item-title');
            const snippetEl = activeItem.querySelector('.note-item-snippet');
            const dateEl = activeItem.querySelector('.note-item-date');
            
            titleEl.textContent = note.title || 'Untitled Note';
            const plainText = stripMarkdown(note.content);
            snippetEl.textContent = plainText ? plainText.substring(0, 60) + (plainText.length > 60 ? '...' : '') : 'Empty note';
            dateEl.dataset.time = note.updatedAt;
            dateEl.textContent = formatRelativeTime(note.updatedAt);
        } else {
            // Re-render sidebar if the active item wasn't in sidebar (due to filtering changes, etc.)
            renderNotesList();
        }
    }
}

function triggerForceSave() {
    if (state.autoSaveTimeout) {
        clearTimeout(state.autoSaveTimeout);
    }
    
    triggerAutoSave();
    // Render list fully to reorder active note to top
    renderNotesList();
    showToast('Note saved', 'success');
}

function setPreviewMode(preview) {
    state.isPreviewMode = preview;
    
    if (preview) {
        // Run Markdown parser
        const markdown = elements.noteTextarea.value;
        elements.noteContentPreview.innerHTML = parseMarkdown(markdown);
        
        // Toggle elements visibility
        elements.noteContentEditor.classList.add('hidden');
        elements.noteContentPreview.classList.remove('hidden');
        
        // Update Button State
        elements.previewToggleText.textContent = 'Edit';
        elements.previewToggleBtn.querySelector('.icon-edit').classList.remove('hidden');
        elements.previewToggleBtn.querySelector('.icon-preview').classList.add('hidden');
        elements.previewToggleBtn.classList.add('btn-primary');
        elements.previewToggleBtn.classList.remove('btn-secondary');
    } else {
        // Toggle elements visibility
        elements.noteContentEditor.classList.remove('hidden');
        elements.noteContentPreview.classList.add('hidden');
        
        // Update Button State
        elements.previewToggleText.textContent = 'Preview';
        elements.previewToggleBtn.querySelector('.icon-edit').classList.add('hidden');
        elements.previewToggleBtn.querySelector('.icon-preview').classList.remove('hidden');
        elements.previewToggleBtn.classList.remove('btn-primary');
        elements.previewToggleBtn.classList.add('btn-secondary');
    }
}

// ----------------------------------------------------
// 4. Backup & Restore (JSON Import/Export)
// ----------------------------------------------------

function exportBackup() {
    try {
        const dataStr = JSON.stringify(state.notes, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        
        const link = document.createElement('a');
        link.download = `sage-notes-backup-${new Date().toISOString().slice(0,10)}.json`;
        link.href = url;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        showToast('Backup file downloaded', 'success');
    } catch (e) {
        showToast('Export failed: ' + e.message, 'error');
    }
}

function importBackup(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(evt) {
        try {
            const importedNotes = JSON.parse(evt.target.result);
            
            // Basic data format validation
            if (!Array.isArray(importedNotes)) {
                throw new Error('Imported data must be an array of notes');
            }
            
            const isValid = importedNotes.every(note => 
                note.hasOwnProperty('id') && 
                note.hasOwnProperty('title') && 
                note.hasOwnProperty('content')
            );
            
            if (!isValid) {
                throw new Error('Invalid note formats in backup file');
            }
            
            // Merge files (overwrites duplicates based on ID, inserts new ones)
            const noteMap = new Map();
            state.notes.forEach(note => noteMap.set(note.id, note));
            
            let countMerged = 0;
            let countNew = 0;
            
            importedNotes.forEach(note => {
                // Ensure date stamps exist
                if (!note.updatedAt) note.updatedAt = Date.now();
                if (!note.category) note.category = 'Personal';
                
                if (noteMap.has(note.id)) {
                    countMerged++;
                } else {
                    countNew++;
                }
                noteMap.set(note.id, note);
            });
            
            state.notes = Array.from(noteMap.values());
            saveNotesToStorage();
            updateNotesCount();
            
            // Refresh selection and list
            state.activeNoteId = null;
            elements.activeNoteView.classList.add('hidden');
            elements.emptyWorkspace.classList.remove('hidden');
            elements.appContainer.classList.remove('show-note');
            
            renderNotesList();
            
            showToast(`Restore complete: ${countNew} new, ${countMerged} overwritten`, 'success');
        } catch (err) {
            showToast('Restore failed: ' + err.message, 'error');
        }
        
        // Reset input file value so another select works
        elements.importFile.value = '';
    };
    reader.readAsText(file);
}

// ----------------------------------------------------
// 5. Utility & Helper Functions
// ----------------------------------------------------

function updateSaveStatusText(isSaved) {
    if (isSaved) {
        elements.saveStatus.textContent = 'Saved';
        elements.saveStatus.classList.remove('unsaved');
    } else {
        elements.saveStatus.textContent = 'Unsaved';
        elements.saveStatus.classList.add('unsaved');
    }
}

function updateStats(text) {
    if (!text) {
        elements.noteStats.textContent = '0 words · 0 chars';
        return;
    }
    const cleanText = text.trim();
    const chars = cleanText.length;
    const words = cleanText === '' ? 0 : cleanText.split(/\s+/).filter(w => w.length > 0).length;
    
    elements.noteStats.textContent = `${words} word${words !== 1 ? 's' : ''} · ${chars} char${chars !== 1 ? 's' : ''}`;
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let icon = '';
    if (type === 'success') {
        icon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    } else if (type === 'error') {
        icon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;
    } else {
        icon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;
    }
    
    toast.innerHTML = `${icon}<span>${escapeHTML(message)}</span>`;
    elements.toastContainer.appendChild(toast);
    
    // Auto remove after 3 seconds
    setTimeout(() => {
        toast.classList.add('toast-closing');
        toast.addEventListener('animationend', () => {
            toast.remove();
        });
    }, 3000);
}

function escapeHTML(str) {
    if (!str) return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function stripMarkdown(md) {
    if (!md) return '';
    return md
        .replace(/#+\s+/g, '') // remove headers
        .replace(/\*\*([^*]+)\*\*/g, '$1') // remove bold
        .replace(/\*([^*]+)\*/g, '$1') // remove italics
        .replace(/`([^`]+)`/g, '$1') // remove inline code
        .replace(/```([\s\S]*?)```/g, '$1') // remove code blocks
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1') // remove links
        .replace(/>\s+/g, '') // remove blockquotes
        .replace(/^-\s+/gm, '') // remove bullet points
        .replace(/^\d+\.\s+/gm, '') // remove numbered list points
        .replace(/\n+/g, ' ') // clean newlines
        .trim();
}

function formatRelativeTime(timestamp) {
    const diffMs = Date.now() - timestamp;
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffSecs < 60) {
        return 'Just now';
    } else if (diffMins < 60) {
        return `${diffMins}m ago`;
    } else if (diffHours < 24) {
        return `${diffHours}h ago`;
    } else if (diffDays < 7) {
        return `${diffDays}d ago`;
    } else {
        const date = new Date(timestamp);
        return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    }
}

// Custom Markdown-to-HTML parser (Regex-based)
function parseMarkdown(md) {
    if (!md) return '<p style="color: var(--outline); font-style: italic;">No content to preview.</p>';
    
    let html = md
        // 1. Escape HTML
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    // 2. Pre-process Code Blocks (extract to protect from further parsing)
    const codeBlocks = [];
    html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (match, lang, code) => {
        const placeholder = `__CODE_BLOCK_PLACEHOLDER_${codeBlocks.length}__`;
        codeBlocks.push(`<pre><code class="language-${lang}">${code.trim()}</code></pre>`);
        return placeholder;
    });

    // 3. Inline Elements
    html = html.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    html = html.replace(/\[([^\]\n]+)\]\(([^)\n]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

    // 4. Line by line parsing for Block Elements
    const lines = html.split('\n');
    let outputLines = [];
    let inList = false;
    let listType = null; // 'ul' or 'ol'
    let inQuote = false;

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i];
        let trimmed = line.trim();
        
        // Check for block tags
        const isBullet = trimmed.startsWith('- ') || trimmed.startsWith('* ');
        const isNumList = /^\d+\.\s/.test(trimmed);
        const isQuote = trimmed.startsWith('&gt; '); // Note: '>' is escaped to '&gt;'
        
        // Handle List Closing
        if (inList && !isBullet && !isNumList) {
            outputLines.push(`</${listType}>`);
            inList = false;
            listType = null;
        }

        // Handle Blockquote Closing
        if (inQuote && !isQuote) {
            outputLines.push('</blockquote>');
            inQuote = false;
        }

        // 1. Headers
        if (line.startsWith('# ')) {
            outputLines.push(`<h1>${line.substring(2)}</h1>`);
        } else if (line.startsWith('## ')) {
            outputLines.push(`<h2>${line.substring(3)}</h2>`);
        } else if (line.startsWith('### ')) {
            outputLines.push(`<h3>${line.substring(4)}</h3>`);
        }
        // 2. Blockquotes
        else if (isQuote) {
            if (!inQuote) {
                inQuote = true;
                outputLines.push('<blockquote>');
            }
            outputLines.push(`<p>${trimmed.substring(5)}</p>`); // '&gt; ' is 5 chars
        }
        // 3. Bullet lists
        else if (isBullet) {
            if (!inList) {
                inList = true;
                listType = 'ul';
                outputLines.push('<ul>');
            }
            outputLines.push(`<li>${trimmed.substring(2)}</li>`);
        }
        // 4. Numbered lists
        else if (isNumList) {
            if (!inList) {
                inList = true;
                listType = 'ol';
                outputLines.push('<ol>');
            }
            const cleanContent = trimmed.replace(/^\d+\.\s+/, '');
            outputLines.push(`<li>${cleanContent}</li>`);
        }
        // 5. Code block placeholder check
        else if (trimmed.startsWith('__CODE_BLOCK_PLACEHOLDER_') && trimmed.endsWith('__')) {
            outputLines.push(trimmed);
        }
        // 6. Horizontal Rules
        else if (trimmed === '---' || trimmed === '***') {
            outputLines.push('<hr>');
        }
        // 7. Empty line
        else if (trimmed === '') {
            outputLines.push('<br>');
        }
        // 8. Paragraphs
        else {
            outputLines.push(`<p>${line}</p>`);
        }
    }

    // Close remaining open tags
    if (inList) outputLines.push(`</${listType}>`);
    if (inQuote) outputLines.push('</blockquote>');

    // 5. Restore Code Blocks
    let finalHtml = outputLines.join('\n');
    codeBlocks.forEach((block, idx) => {
        finalHtml = finalHtml.replace(`__CODE_BLOCK_PLACEHOLDER_${idx}__`, block);
    });

    // Clean up empty lines inside code blocks/blockquotes, and extra linebreaks
    finalHtml = finalHtml.replace(/<p><br><\/p>/g, '<br>');
    finalHtml = finalHtml.replace(/<br>\n<br>/g, '<br>');
    
    return finalHtml;
}

// ----------------------------------------------------
// 6. Event Listeners Setup
// ----------------------------------------------------

function setupEventListeners() {
    // Note Selection & Editing Action
    elements.newNoteBtn.addEventListener('click', createNewNote);
    elements.emptyNewNoteBtn.addEventListener('click', createNewNote);
    
    // Editor Inputs
    elements.noteTitleInput.addEventListener('input', handleContentChange);
    elements.noteTitleInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            elements.noteTextarea.focus();
        }
    });
    elements.noteTextarea.addEventListener('input', handleContentChange);
    
    elements.noteCategorySelect.addEventListener('change', () => {
        if (!state.activeNoteId) return;
        const note = state.notes.find(n => n.id === state.activeNoteId);
        if (note) {
            note.category = elements.noteCategorySelect.value;
            note.updatedAt = Date.now();
            saveNotesToStorage();
            renderNotesList();
            showToast(`Note moved to ${note.category}`, 'info');
        }
    });
    
    // Workspace Toolbar Action buttons
    elements.saveNoteBtn.addEventListener('click', triggerForceSave);
    elements.deleteNoteBtn.addEventListener('click', () => {
        if (state.activeNoteId && confirm('Are you sure you want to delete this note?')) {
            deleteNote(state.activeNoteId);
        }
    });
    
    elements.previewToggleBtn.addEventListener('click', () => {
        setPreviewMode(!state.isPreviewMode);
    });
    
    // Mobile Back Button
    elements.mobileBackBtn.addEventListener('click', () => {
        // Auto save before going back
        if (state.autoSaveTimeout) {
            clearTimeout(state.autoSaveTimeout);
        }
        triggerAutoSave();
        renderNotesList();
        
        // Slide out workspace
        state.activeNoteId = null;
        elements.appContainer.classList.remove('show-note');
        
        // Remove active class from note-item cards
        const noteItems = elements.notesList.querySelectorAll('.note-item');
        noteItems.forEach(item => item.classList.remove('active'));
    });
    
    // Search Notes Filter
    elements.searchInput.addEventListener('input', (e) => {
        state.filterText = e.target.value;
        renderNotesList();
    });
    
    // Category Chips Filter
    elements.categoryChips.addEventListener('click', (e) => {
        const chip = e.target.closest('.chip');
        if (!chip) return;
        
        // Toggle Active style
        const activeChip = elements.categoryChips.querySelector('.chip.active');
        if (activeChip) activeChip.classList.remove('active');
        chip.classList.add('active');
        
        state.filterCategory = chip.dataset.category;
        renderNotesList();
    });
    
    // Import / Export
    elements.exportBtn.addEventListener('click', exportBackup);
    elements.importFile.addEventListener('change', importBackup);
    
    // Keybinds (Ctrl + S to save, Esc to go back on mobile, etc.)
    window.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
            e.preventDefault();
            if (state.activeNoteId) {
                triggerForceSave();
            }
        }
    });
}

// Start the app on load
window.addEventListener('DOMContentLoaded', init);
