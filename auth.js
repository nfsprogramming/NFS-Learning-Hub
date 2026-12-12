import { auth, db } from './firebase.js';
import { 
    GoogleAuthProvider, 
    signInWithPopup, 
    signOut, 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.7.2/firebase-auth.js";
import { 
    doc, 
    setDoc, 
    getDoc, 
    updateDoc 
} from "https://www.gstatic.com/firebasejs/10.7.2/firebase-firestore.js";

const provider = new GoogleAuthProvider();

// DOM Elements
const loginBtn = document.querySelector('.btn-premium'); // We'll repurpose or add a new login button
const navActions = document.querySelector('.nav-actions');

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[ch]));
}

function safeImageUrl(url) {
    try {
        const parsed = new URL(String(url || ''));
        return (parsed.protocol === 'https:' || parsed.protocol === 'http:') ? parsed.href : 'favicon.png';
    } catch {
        return 'favicon.png';
    }
}

// Update UI based on Auth State
onAuthStateChanged(auth, async (user) => {
    if (user) {
        updateUIForUser(user);
        loadUserProgress(user.uid);
    } else {
        updateUIForGuest();
    }
});

function updateUIForUser(user) {
    const navActions = document.querySelector('.nav-actions');
    if (!navActions) return;

    const displayName = user.displayName || 'Learner';
    const firstName = displayName.trim().split(/\s+/)[0] || 'Learner';
    const safeName = escapeHtml(displayName);
    const safeFirst = escapeHtml(firstName);
    const safeEmail = escapeHtml(user.email || '');
    const safePhoto = escapeHtml(safeImageUrl(user.photoURL));

    navActions.innerHTML = `
        <button class="btn-gold" onclick="openPremiumModal()">Premium Pro</button>
        <div class="user-profile" id="user-profile-btn" onclick="toggleLogoutMenu(event)">
            <img src="${safePhoto}" alt="Profile" referrerpolicy="no-referrer">
            <span>${safeFirst}</span>
        </div>
        <div id="logout-menu">
            <div style="padding: 10px 15px; border-bottom: 1px solid rgba(255,255,255,0.05); margin-bottom: 5px;">
                <div style="color: #fff; font-size: 0.85rem; font-weight: 700;">${safeName}</div>
                <div style="color: #64748b; font-size: 0.75rem;">${safeEmail}</div>
            </div>
            <button class="logout-item" onclick="viewProgress()">
                <i class="fa-solid fa-chart-line" style="color:#00f2ff;"></i> My Progress
            </button>
            <button class="logout-item" onclick="openPremiumModal()">
                <i class="fa-solid fa-certificate" style="color:#ffc107;"></i> My Certificates
            </button>
            <button class="logout-item danger" onclick="handleLogout()">
                <i class="fa-solid fa-right-from-bracket"></i> Logout
            </button>
        </div>
    `;
}

function updateUIForGuest() {
    const navActions = document.querySelector('.nav-actions');
    navActions.innerHTML = `
        <button class="btn-gold" onclick="openPremiumModal()">Premium Pro</button>
        <button class="btn-white" onclick="handleLogin()" title="Login to save progress">
            <i class="fa-brands fa-google"></i> Sign in
        </button>
    `;
}

window.handleLogin = async () => {
    try {
        await signInWithPopup(auth, provider);
    } catch (error) {
        console.error("Login Error:", error);
    }
};

window.handleLogout = async () => {
    try {
        await signOut(auth);
    } catch (error) {
        console.error("Logout Error:", error);
    }
};

window.toggleLogoutMenu = (e) => {
    if (e) e.stopPropagation();
    const menu = document.getElementById('logout-menu');
    if (menu) menu.classList.toggle('show');
};

// Close menu when clicking outside
document.addEventListener('click', (e) => {
    const menu = document.getElementById('logout-menu');
    const profileBtn = document.getElementById('user-profile-btn');
    if (menu && menu.classList.contains('show') && !menu.contains(e.target) && (!profileBtn || !profileBtn.contains(e.target))) {
        menu.classList.remove('show');
    }
});

window.toggleSearch = () => {
    const bar = document.getElementById('search-bar') || document.getElementById('hub-search-bar');
    if (!bar) return;
    bar.classList.toggle('active');
    if (bar.classList.contains('active')) {
        const input = document.getElementById('search-input') || document.getElementById('course-search');
        if (input) input.focus();
    }
};

window.filterCourses = (query) => {
    const q = query.toLowerCase();
    document.querySelectorAll('.course-card').forEach(card => {
        const name = card.querySelector('.course-name').textContent.toLowerCase();
        const info = card.querySelector('.course-info').textContent.toLowerCase();
        if (name.includes(q) || info.includes(q)) {
            card.style.display = 'flex';
        } else {
            card.style.display = 'none';
        }
    });
};

window.showComingSoon = (feature) => {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    const icon = document.createElement('i');
    icon.className = 'fa-solid fa-clock-rotate-left';
    toast.appendChild(icon);
    toast.appendChild(document.createTextNode(` ${String(feature ?? 'Feature')} Coming Soon!`));
    container.appendChild(toast);
    
    // Trigger animation
    setTimeout(() => toast.classList.add('show'), 10);
    
    // Remove after 3s
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400);
    }, 3000);
};

window.viewProgress = () => {
    document.querySelector('.course-section').scrollIntoView({ behavior: 'smooth' });
    const menu = document.getElementById('logout-menu');
    if (menu) menu.classList.remove('show');
};

// Progress management
async function loadUserProgress(uid) {
    try {
        const docRef = doc(db, "users", uid);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            const progress = docSnap.data().progress || {};
            applyProgressToUI(progress);
        }
    } catch (e) {
        console.error("Error loading progress:", e);
    }
}

function applyProgressToUI(progress) {
    // Find course cards and mark them as completed if they are in the database
    document.querySelectorAll('.course-card').forEach(card => {
        const courseName = card.querySelector('.course-name').textContent;
        if (progress[courseName] === 'Completed') {
            if (!card.querySelector('.status-badge')) {
                const badge = document.createElement('div');
                badge.className = 'status-badge';
                badge.textContent = 'Completed';
                card.appendChild(badge);
                card.classList.add('active');
            }
        }
    });
}

// Function to save progress (can be called from individual course pages later)
const ALLOWED_STATUSES = new Set(['Completed', 'In Progress', 'Not Started']);
window.saveCourseProgress = async (courseName, status) => {
    const user = auth.currentUser;
    if (!user) return;
    if (typeof courseName !== 'string' || !courseName.trim() || courseName.length > 200) return;
    if (!ALLOWED_STATUSES.has(status)) return;

    const docRef = doc(db, "users", user.uid);
    try {
        await setDoc(docRef, {
            progress: {
                [courseName.trim()]: status
            }
        }, { merge: true });
    } catch (e) {
        console.error("Error saving progress:", e);
    }
};
