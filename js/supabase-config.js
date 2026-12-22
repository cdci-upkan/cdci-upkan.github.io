/**
 * CDCI-UPKAN Supabase Configuration & Client
 * Campus des Développeurs et Chercheurs en Informatique de l'UPKAN
 * Devise : Concevoir • Digitaliser • Innover
 */

// ============================================================================
// CONFIGURATION SUPABASE (Clés publiques sécurisées par RLS PostgreSQL)
// ============================================================================
const SUPABASE_URL = 'https://uqrzikftbfgktikvdwxs.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_j7gGpCLqNEsDK7zbpMk-7A_Gc204ufB';

let supabaseClient = null;

if (window.supabase && SUPABASE_URL && SUPABASE_URL.includes('supabase.co')) {
    try {
        supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    } catch (e) {
        console.warn('Erreur initialisation Supabase client:', e);
    }
}

// Helper global pour l'authentification et les rôles
const CDCIAuth = {
    async getSession() {
        if (!supabaseClient) return null;
        try {
            const { data: { session }, error } = await supabaseClient.auth.getSession();
            if (error) throw error;
            return session;
        } catch (e) {
            console.error('Erreur getSession:', e);
            return null;
        }
    },

    async getUserProfile(userId) {
        if (!supabaseClient) return null;
        try {
            const { data, error } = await supabaseClient
                .from('profiles')
                .select('*')
                .eq('id', userId)
                .single();
            if (error) throw error;
            return data;
        } catch (e) {
            console.error('Erreur getUserProfile:', e);
            return null;
        }
    },

    async signIn(email, password) {
        if (!supabaseClient) {
            throw new Error("Supabase n'est pas initialisé.");
        }
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return data;
    },

    async signUp(email, password, metadata) {
        if (!supabaseClient) {
            throw new Error("Supabase n'est pas initialisé.");
        }
        const { data, error } = await supabaseClient.auth.signUp({
            email,
            password,
            options: { data: metadata }
        });
        if (error) throw error;
        return data;
    },

    async signOut() {
        if (!supabaseClient) return;
        await supabaseClient.auth.signOut();
        window.location.href = 'index.html';
    }
};

// Injection de la Navbar, du Footer et du Modal d'Authentification sur toutes les pages
document.addEventListener('DOMContentLoaded', async () => {
    injectNavbar();
    injectFooter();
    injectAuthModal();
    updateAuthUI();
});

function injectNavbar() {
    const navPlaceholder = document.getElementById('navbar-placeholder');
    if (!navPlaceholder) return;

    const currentPage = window.location.pathname.split('/').pop() || 'index.html';

    navPlaceholder.innerHTML = `
    <nav class="bg-slate-900 text-white sticky top-0 z-50 shadow-xl border-b border-indigo-500/20 backdrop-blur-md bg-opacity-95">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="flex items-center justify-between h-20">
                <!-- Logo & Brand (logo.png) -->
                <div class="flex items-center space-x-3">
                    <a href="index.html" class="flex items-center space-x-3 group">
                        <img src="logo.png" alt="CDCI-UPKAN Logo" onerror="this.onerror=null; this.src='https://via.placeholder.com/150/0f172a/6366f1?text=CDCI';" class="w-12 h-12 rounded-xl object-cover shadow-lg group-hover:scale-105 transition-transform duration-300 border border-indigo-500/30">
                        <div>
                            <span class="text-xl font-black tracking-wider bg-gradient-to-r from-indigo-400 via-cyan-300 to-white bg-clip-text text-transparent">CDCI-UPKAN</span>
                            <span class="block text-[10px] tracking-widest text-indigo-300 uppercase font-semibold">Concevoir • Digitaliser • Innover</span>
                        </div>
                    </a>
                </div>

                <!-- Desktop Menu -->
                <div class="hidden lg:flex items-center space-x-1">
                    <a href="index.html" class="px-3 py-2 rounded-lg text-sm font-medium transition-colors ${currentPage === 'index.html' || currentPage === '' ? 'bg-indigo-600/30 text-cyan-300 border border-indigo-500/30' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}">Accueil</a>
                    <a href="structure.html" class="px-3 py-2 rounded-lg text-sm font-medium transition-colors ${currentPage === 'structure.html' ? 'bg-indigo-600/30 text-cyan-300 border border-indigo-500/30' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}">La Structure</a>
                    <a href="exposes.html" class="px-3 py-2 rounded-lg text-sm font-medium transition-colors ${currentPage === 'exposes.html' ? 'bg-indigo-600/30 text-cyan-300 border border-indigo-500/30' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}">Exposés & Veille</a>
                    <a href="accompagnement.html" class="px-3 py-2 rounded-lg text-sm font-medium transition-colors ${currentPage === 'accompagnement.html' ? 'bg-indigo-600/30 text-cyan-300 border border-indigo-500/30' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}">Accompagnement LMD</a>
                    <a href="projets.html" class="px-3 py-2 rounded-lg text-sm font-medium transition-colors ${currentPage === 'projets.html' ? 'bg-indigo-600/30 text-cyan-300 border border-indigo-500/30' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}">Projets & Labo</a>
                    <a href="digitalisation.html" class="px-3 py-2 rounded-lg text-sm font-medium transition-colors ${currentPage === 'digitalisation.html' ? 'bg-indigo-600/30 text-cyan-300 border border-indigo-500/30' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}">Digitalisation UPKAN</a>
                    <a href="adhesion.html" class="px-3 py-2 rounded-lg text-sm font-medium transition-colors ${currentPage === 'adhesion.html' ? 'bg-indigo-600/30 text-cyan-300 border border-indigo-500/30' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}">Adhésion</a>
                </div>

                <!-- Right Actions & Auth Button -->
                <div class="hidden lg:flex items-center space-x-4">
                    <div id="auth-nav-container">
                        <button onclick="openAuthModal()" class="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/25 transition-all transform hover:-translate-y-0.5">
                            <i class="fas fa-user-circle mr-2"></i>Connexion
                        </button>
                    </div>
                </div>

                <!-- Mobile menu button -->
                <div class="lg:hidden flex items-center space-x-3">
                    <button id="mobile-menu-btn" class="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 focus:outline-none">
                        <i class="fas fa-bars text-xl"></i>
                    </button>
                </div>
            </div>
        </div>

        <!-- Mobile Menu Dropdown -->
        <div id="mobile-menu" class="hidden lg:hidden bg-slate-900 border-t border-slate-800 px-4 pt-2 pb-6 space-y-2">
            <a href="index.html" class="block px-3 py-2 rounded-lg text-base font-medium text-slate-300 hover:bg-slate-800 hover:text-white">Accueil</a>
            <a href="structure.html" class="block px-3 py-2 rounded-lg text-base font-medium text-slate-300 hover:bg-slate-800 hover:text-white">La Structure</a>
            <a href="exposes.html" class="block px-3 py-2 rounded-lg text-base font-medium text-slate-300 hover:bg-slate-800 hover:text-white">Exposés & Veille</a>
            <a href="accompagnement.html" class="block px-3 py-2 rounded-lg text-base font-medium text-slate-300 hover:bg-slate-800 hover:text-white">Accompagnement LMD</a>
            <a href="projets.html" class="block px-3 py-2 rounded-lg text-base font-medium text-slate-300 hover:bg-slate-800 hover:text-white">Projets & Labo</a>
            <a href="digitalisation.html" class="block px-3 py-2 rounded-lg text-base font-medium text-slate-300 hover:bg-slate-800 hover:text-white">Digitalisation UPKAN</a>
            <a href="adhesion.html" class="block px-3 py-2 rounded-lg text-base font-medium text-slate-300 hover:bg-slate-800 hover:text-white">Adhésion</a>
            <div class="pt-4 border-t border-slate-800" id="mobile-auth-container">
                <button onclick="openAuthModal()" class="w-full text-center px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold shadow">
                    Connexion / Espace Membre
                </button>
            </div>
        </div>
    </nav>
    `;

    document.getElementById('mobile-menu-btn')?.addEventListener('click', () => {
        const menu = document.getElementById('mobile-menu');
        menu?.classList.toggle('hidden');
    });
}

function injectFooter() {
    const footerPlaceholder = document.getElementById('footer-placeholder');
    if (!footerPlaceholder) return;

    footerPlaceholder.innerHTML = `
    <footer class="bg-slate-950 text-slate-400 border-t border-slate-800/80 pt-16 pb-12">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
                <div>
                    <div class="flex items-center space-x-3 mb-4">
                        <img src="logo.png" alt="CDCI-UPKAN" onerror="this.onerror=null; this.src='https://via.placeholder.com/150/0f172a/6366f1?text=CDCI';" class="w-10 h-10 rounded-lg object-cover">
                        <span class="text-lg font-bold text-white tracking-wider">CDCI-UPKAN</span>
                    </div>
                    <p class="text-sm text-slate-400 mb-4 leading-relaxed">
                        Campus des Développeurs et Chercheurs en Informatique de l'Université Pédagogique de Kananga. Fédérer les compétences pour l'excellence et la transformation numérique.
                    </p>
                    <div class="inline-block px-3 py-1 rounded-full bg-indigo-950 border border-indigo-500/30 text-indigo-300 text-xs font-semibold tracking-wide">
                        Devise : Concevoir • Digitaliser • Innover
                    </div>
                </div>

                <div>
                    <h3 class="text-white font-semibold text-sm uppercase tracking-wider mb-4 border-l-2 border-cyan-500 pl-3">Cellules Techniques</h3>
                    <ul class="space-y-2 text-sm">
                        <li><a href="structure.html#cellules" class="hover:text-cyan-400 transition-colors">Recherche & Accompagnement LMD</a></li>
                        <li><a href="structure.html#cellules" class="hover:text-cyan-400 transition-colors">Génie Logiciel & Modélisation</a></li>
                        <li><a href="structure.html#cellules" class="hover:text-cyan-400 transition-colors">Réseaux & Sécurité</a></li>
                        <li><a href="structure.html#cellules" class="hover:text-cyan-400 transition-colors">Digitalisation des Services UPKAN</a></li>
                    </ul>
                </div>

                <div>
                    <h3 class="text-white font-semibold text-sm uppercase tracking-wider mb-4 border-l-2 border-indigo-500 pl-3">Liens Rapides</h3>
                    <ul class="space-y-2 text-sm">
                        <li><a href="exposes.html" class="hover:text-cyan-400 transition-colors">Calendrier des Exposés</a></li>
                        <li><a href="accompagnement.html" class="hover:text-cyan-400 transition-colors">Clinique de Rédaction Mémoire</a></li>
                        <li><a href="projets.html" class="hover:text-cyan-400 transition-colors">Catalogue des Projets & Labo</a></li>
                        <li><a href="adhesion.html" class="hover:text-cyan-400 transition-colors">Candidature en Ligne</a></li>
                    </ul>
                </div>

                <div>
                    <h3 class="text-white font-semibold text-sm uppercase tracking-wider mb-4 border-l-2 border-purple-500 pl-3">Gouvernance & Admin</h3>
                    <p class="text-sm mb-2"><i class="fas fa-university mr-2 text-indigo-400"></i>UPKAN, Kananga, RDC</p>
                    <p class="text-sm mb-4"><i class="fas fa-envelope mr-2 text-indigo-400"></i>contact@cdci-upkan.org</p>
                    <button onclick="handleAdminAccess(event)" class="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-slate-900 border border-indigo-500/30 text-cyan-300 text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer">
                        <i class="fas fa-shield-alt"></i>
                        <span>Accès Panel Administration</span>
                    </button>
                </div>
            </div>

            <div class="pt-8 border-t border-slate-900 flex flex-col md:flex-row items-center justify-between text-xs text-slate-500">
                <p>&copy; 2026 CDCI-UPKAN. Université Pédagogique de Kananga (UPKAN). Tous droits réservés.</p>
                <p class="mt-2 md:mt-0">Initiative menée par NKASHAMA KALALA Gérard (Master 1 Ingénierie Logicielle)</p>
            </div>
        </div>
    </footer>
    `;
}

function injectAuthModal() {
    if (document.getElementById('auth-modal')) return;

    const modalHTML = `
    <div id="auth-modal" class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm hidden">
        <div class="glass-card w-full max-w-md p-8 rounded-3xl shadow-2xl border border-indigo-500/30 relative">
            <button onclick="closeAuthModal()" class="absolute top-4 right-4 text-slate-400 hover:text-white">
                <i class="fas fa-times text-xl"></i>
            </button>
            <div class="text-center mb-6">
                <div class="w-12 h-12 rounded-xl bg-gradient-to-tr from-indigo-600 to-cyan-500 flex items-center justify-center mx-auto mb-3 text-white text-xl font-bold">
                    <i class="fas fa-user-lock"></i>
                </div>
                <h3 class="text-2xl font-bold text-white">Espace Membre CDCI</h3>
                <p class="text-xs text-slate-400 mt-1">Connexion sécurisée via Supabase Auth</p>
            </div>

            <form id="login-form" onsubmit="handleLogin(event)" class="space-y-4">
                <div>
                    <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Adresse Email</label>
                    <input type="email" id="login-email" required class="w-full px-4 py-3 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-indigo-500 text-sm" placeholder="votre.email@upkan.ac.cd">
                </div>
                <div>
                    <label class="block text-xs font-semibold text-slate-300 uppercase mb-1">Mot de passe</label>
                    <input type="password" id="login-password" required class="w-full px-4 py-3 rounded-xl bg-slate-900 border border-slate-800 text-white focus:outline-none focus:border-indigo-500 text-sm" placeholder="••••••••">
                </div>
                <div id="login-error" class="text-red-400 text-xs hidden"></div>
                <button type="submit" class="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 text-white font-bold shadow-lg shadow-indigo-600/30 hover:opacity-95 transition-opacity">
                    Se connecter
                </button>
            </form>

            <div class="mt-6 text-center text-xs text-slate-400">
                Pas encore de compte ? <a href="adhesion.html" class="text-cyan-400 font-semibold hover:underline">Soumettre une candidature</a>
            </div>
        </div>
    </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

// Fonctions globales Auth & Admin Access
window.openAuthModal = function() {
    document.getElementById('auth-modal')?.classList.remove('hidden');
};

window.closeAuthModal = function() {
    document.getElementById('auth-modal')?.classList.add('hidden');
};

window.handleLogin = async function(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    const errDiv = document.getElementById('login-error');
    errDiv.classList.add('hidden');

    try {
        const authData = await CDCIAuth.signIn(email, password);
        const userId = authData.user.id;
        const profile = await CDCIAuth.getUserProfile(userId);

        if (!profile || profile.statut_compte !== 'active') {
            await CDCIAuth.signOut();
            throw new Error("Votre compte est actuellement en attente de validation par le Bureau Exécutif du CDCI-UPKAN.");
        }

        window.location.href = 'dashboard.html';
    } catch (err) {
        console.error('Erreur login:', err);
        errDiv.textContent = err.message || 'Erreur de connexion. Vérifiez vos identifiants ou l\'état de votre compte.';
        errDiv.classList.remove('hidden');
    }
};

window.handleAdminAccess = async function(e) {
    e.preventDefault();
    if (!supabaseClient) {
        openAuthModal();
        return;
    }
    const session = await CDCIAuth.getSession();
    if (!session) {
        openAuthModal();
        return;
    }
    const profile = await CDCIAuth.getUserProfile(session.user.id);
    if (profile && (profile.role === 'admin' || profile.role === 'cell_lead') && profile.statut_compte === 'active') {
        window.location.href = 'admin.html';
    } else {
        alert("Accès refusé : votre compte ne dispose pas des privilèges administrateur actifs.");
        window.location.href = 'dashboard.html';
    }
};

async function updateAuthUI() {
    if (!supabaseClient) return;
    try {
        const session = await CDCIAuth.getSession();
        const navContainer = document.getElementById('auth-nav-container');
        const mobileContainer = document.getElementById('mobile-auth-container');

        if (session && session.user) {
            const profile = await CDCIAuth.getUserProfile(session.user.id);

            if (!profile || profile.statut_compte !== 'active') {
                return;
            }

            const userName = profile?.nom_complet || session.user.email.split('@')[0];

            if (navContainer) {
                navContainer.innerHTML = `
                    <div class="flex items-center space-x-3">
                        <a href="dashboard.html" class="flex items-center space-x-2 px-3 py-2 rounded-xl bg-slate-800 border border-indigo-500/30 text-white text-sm font-medium hover:bg-slate-700 transition-colors">
                            <div class="w-7 h-7 rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500 flex items-center justify-center text-xs font-bold text-white">
                                ${userName.charAt(0).toUpperCase()}
                            </div>
                            <span class="max-w-[100px] truncate">${userName}</span>
                        </a>
                        <button onclick="CDCIAuth.signOut()" title="Se déconnecter" class="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-red-400 hover:bg-slate-700 transition-colors">
                            <i class="fas fa-sign-out-alt"></i>
                        </button>
                    </div>
                `;
            }
            if (mobileContainer) {
                mobileContainer.innerHTML = `
                    <a href="dashboard.html" class="block w-full text-center px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold mb-2">
                        <i class="fas fa-tachometer-alt mr-2"></i>Mon Tableau de Bord
                    </a>
                    <button onclick="CDCIAuth.signOut()" class="block w-full text-center px-4 py-2 rounded-xl bg-red-600/20 border border-red-500/30 text-red-400 font-semibold">
                        <i class="fas fa-sign-out-alt mr-2"></i>Déconnexion
                    </button>
                `;
            }
        }
    } catch (e) {
        console.warn('Erreur mise à jour UI Auth:', e);
    }
}
