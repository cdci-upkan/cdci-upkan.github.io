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

// Gérer automatiquement le retour de confirmation d'e-mail (PKCE flow Supabase v2)
if (window.location.search.includes('code=')) {
    window.addEventListener('DOMContentLoaded', async () => {
        if (supabaseClient) {
            try {
                await supabaseClient.auth.exchangeCodeForSession(window.location.href);
            } catch (e) {
                console.error('Erreur échange code PKCE:', e);
            }
        }
    });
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
    },

    async updateProfileInfo({ pseudo, avatar_url, telephone, nom_complet, email, promotion, matricule_upkan }) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");
        const session = await this.getSession();
        if (!session) throw new Error("Non connecté");

        const currentProf = await this.getUserProfile(session.user.id);
        const userEmail = session.user.email;
        const fallbackName = session.user.user_metadata?.nom_complet || userEmail.split('@')[0];

        const updates = {
            id: session.user.id,
            email: (email && typeof email === 'string' && email.trim() !== '') ? email : (currentProf?.email || userEmail),
            nom_complet: (nom_complet && typeof nom_complet === 'string' && nom_complet.trim() !== '') ? nom_complet : (currentProf?.nom_complet || fallbackName),
            pseudo: (pseudo && typeof pseudo === 'string' && pseudo.trim() !== '') ? pseudo : (currentProf?.pseudo || fallbackName),
            avatar_url: avatar_url !== undefined ? avatar_url : (currentProf?.avatar_url || null),
            telephone: telephone !== undefined ? telephone : (currentProf?.telephone || null),
            promotion: promotion !== undefined ? promotion : (currentProf?.promotion || ''),
            matricule_upkan: matricule_upkan !== undefined ? matricule_upkan : (currentProf?.matricule_upkan || ''),
            role: currentProf?.role || 'member',
            statut_compte: currentProf?.statut_compte || 'active'
        };

        // Utilisation de upsert pour créer le profil s'il n'existe pas encore
        const { data, error } = await supabaseClient
            .from('profiles')
            .upsert(updates)
            .select()
            .single();

        if (error) throw error;
        return data;
    },

    async updateUserPassword(currentPassword, newPassword) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");
        const session = await this.getSession();
        if (!session) throw new Error("Non connecté");

        // 1. Re-authentifier avec l'ancien mot de passe
        const { error: signInError } = await supabaseClient.auth.signInWithPassword({
            email: session.user.email,
            password: currentPassword
        });

        if (signInError) {
            throw new Error("L'ancien mot de passe est incorrect. Vérification échouée.");
        }

        // 2. Mettre à jour avec le nouveau mot de passe
        const { data, error } = await supabaseClient.auth.updateUser({
            password: newPassword
        });

        if (error) throw error;
        return data;
    }
};

// ============================================================================
// MODULE MESSAGERIE INTERNE (CDCIMessaging)
// ============================================================================
const CDCIMessaging = {
    async getAllMembers() {
        if (!supabaseClient) return [];
        try {
            const { data, error } = await supabaseClient
                .from('profiles')
                .select('id, nom_complet, pseudo, avatar_url, role, promotion, matricule_upkan, statut_compte')
                .eq('statut_compte', 'active')
                .order('nom_complet', { ascending: true });
            if (error) throw error;
            return data || [];
        } catch (e) {
            console.error('Erreur getAllMembers:', e);
            return [];
        }
    },

    async getConversation(otherUserId) {
        if (!supabaseClient) return [];
        const session = await CDCIAuth.getSession();
        if (!session) return [];
        const currentUserId = session.user.id;

        try {
            const { data, error } = await supabaseClient
                .from('messages')
                .select('*')
                .or(`and(sender_id.eq.${currentUserId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${currentUserId})`)
                .order('created_at', { ascending: true });
            if (error) throw error;
            return data || [];
        } catch (e) {
            console.error('Erreur getConversation:', e);
            return [];
        }
    },

    async sendMessage(receiverId, content) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");
        const session = await CDCIAuth.getSession();
        if (!session) throw new Error("Non connecté");
        const currentUserId = session.user.id;

        // Vérifier si l'expéditeur a été restreint pour ce destinataire spécifique par l'admin
        const senderProfile = await CDCIAuth.getUserProfile(currentUserId);
        const blockedList = senderProfile?.blocked_recipient_ids || [];
        if (Array.isArray(blockedList) && blockedList.includes(receiverId)) {
            throw new Error("Votre compte a été restreint par l'administration. Vous ne pouvez plus envoyer de messages à cet utilisateur.");
        }

        const { data, error } = await supabaseClient
            .from('messages')
            .insert([{
                sender_id: currentUserId,
                receiver_id: receiverId,
                content: content,
                status: 'sent',
                is_read: false
            }])
            .select()
            .single();

        if (error) throw error;
        return data;
    },

    subscribeToMessages(currentUserId, onNewMessageCallback, onMessageUpdateCallback) {
        if (!supabaseClient) return null;
        return supabaseClient
            .channel('public:messages')
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'messages',
                    filter: `receiver_id=eq.${currentUserId}`
                },
                (payload) => {
                    if (onNewMessageCallback) onNewMessageCallback(payload.new);
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'messages',
                    filter: `sender_id=eq.${currentUserId}`
                },
                (payload) => {
                    if (onMessageUpdateCallback) onMessageUpdateCallback(payload.new);
                }
            )
            .subscribe();
    },

    async getUnreadCount() {
        if (!supabaseClient) return 0;
        const session = await CDCIAuth.getSession();
        if (!session) return 0;
        const currentUserId = session.user.id;
        try {
            const { count, error } = await supabaseClient
                .from('messages')
                .select('*', { count: 'exact', head: true })
                .eq('receiver_id', currentUserId)
                .eq('is_read', false);
            if (error) throw error;
            return count || 0;
        } catch (e) {
            console.error('Erreur getUnreadCount:', e);
            return 0;
        }
    },

    async markConversationAsRead(otherUserId) {
        if (!supabaseClient) return;
        const session = await CDCIAuth.getSession();
        if (!session) return;
        const currentUserId = session.user.id;
        try {
            await supabaseClient
                .from('messages')
                .update({ is_read: true, status: 'read' })
                .eq('receiver_id', currentUserId)
                .eq('sender_id', otherUserId)
                .eq('is_read', false);
        } catch (e) {
            console.error('Erreur markConversationAsRead:', e);
        }
    },

    async markDeliveredMessages() {
        if (!supabaseClient) return;
        const session = await CDCIAuth.getSession();
        if (!session) return;
        const currentUserId = session.user.id;
        try {
            await supabaseClient
                .from('messages')
                .update({ status: 'delivered' })
                .eq('receiver_id', currentUserId)
                .eq('status', 'sent');
        } catch (e) {
            console.error('Erreur markDeliveredMessages:', e);
        }
    },

    async reportMessage({ messageId, reportedUserId, messageContent, reason }) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");
        const session = await CDCIAuth.getSession();
        if (!session) throw new Error("Non connecté");

        const { data, error } = await supabaseClient
            .from('message_reports')
            .insert([{
                reporter_id: session.user.id,
                reported_user_id: reportedUserId,
                message_id: messageId,
                message_content: messageContent,
                reason: reason
            }]);

        if (error) throw error;
        return data;
    }
};

// ============================================================================
// MODULE FIL D'ACTUALITÉS PUBLIQUES (CDCINewsfeed)
// ============================================================================
const CDCINewsfeed = {
    // Redimensionnement et conversion automatique en WebP ultra léger (Canvas HTML5)
    async compressImageToWebP(file, maxWidth = 1080, quality = 0.8) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = (event) => {
                const img = new Image();
                img.src = event.target.result;
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    let width = img.width;
                    let height = img.height;

                    if (width > maxWidth) {
                        height = Math.round((height * maxWidth) / width);
                        width = maxWidth;
                    }

                    canvas.width = width;
                    canvas.height = height;

                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, width, height);

                    const webpBase64 = canvas.toDataURL('image/webp', quality);
                    resolve(webpBase64);
                };
                img.onerror = (err) => reject(err);
            };
            reader.onerror = (err) => reject(err);
        });
    },

    async getFeedPosts() {
        if (!supabaseClient) return [];
        try {
            const { data, error } = await supabaseClient
                .from('feed_posts')
                .select(`
                    *,
                    author:profiles(id, nom_complet, pseudo, avatar_url, role, promotion),
                    likes:feed_likes(id, user_id),
                    comments:feed_comments(id)
                `)
                .order('created_at', { ascending: false });
            if (error) throw error;
            return data || [];
        } catch (e) {
            console.error('Erreur getFeedPosts:', e);
            return [];
        }
    },

    async createPost(content, imageWebP = null) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");
        const session = await CDCIAuth.getSession();
        if (!session) throw new Error("Non connecté");

        const { data, error } = await supabaseClient
            .from('feed_posts')
            .insert([{
                author_id: session.user.id,
                content: content,
                image_url: imageWebP
            }])
            .select()
            .single();

        if (error) throw error;

        // Gérer les mentions @pseudo (tags) dans le post
        const mentionMatches = content.match(/@([a-zA-Z0-9_.-]+)/g);
        if (mentionMatches && mentionMatches.length > 0) {
            const pseudos = mentionMatches.map(m => m.substring(1));
            const { data: taggedUsers } = await supabaseClient
                .from('profiles')
                .select('id, pseudo')
                .in('pseudo', pseudos);

            if (taggedUsers) {
                for (const tu of taggedUsers) {
                    await CDCINotifications.createNotification({
                        userId: tu.id,
                        actorId: session.user.id,
                        type: 'TAG',
                        referenceId: data.id,
                        content: 'vous a mentionné dans une publication.'
                    });
                }
            }
        }

        return data;
    },

    async togglePostLike(postId) {
        if (!supabaseClient) return;
        const session = await CDCIAuth.getSession();
        if (!session) return;
        const userId = session.user.id;

        const { data: existing } = await supabaseClient
            .from('feed_likes')
            .select('id')
            .eq('post_id', postId)
            .eq('user_id', userId)
            .single();

        if (existing) {
            await supabaseClient.from('feed_likes').delete().eq('id', existing.id);
        } else {
            await supabaseClient.from('feed_likes').insert([{ post_id: postId, user_id: userId }]);
            const { data: postData } = await supabaseClient.from('feed_posts').select('author_id').eq('id', postId).single();
            if (postData) {
                await CDCINotifications.createNotification({
                    userId: postData.author_id,
                    actorId: userId,
                    type: 'LIKE_POST',
                    referenceId: postId,
                    content: 'a aimé votre publication.'
                });
            }
        }
    },

    formatMentions(text) {
        if (!text) return '';
        const escaped = text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
        return escaped.replace(/@([a-zA-Z0-9_.-]+)/g, '<span class="text-cyan-400 font-semibold bg-cyan-950/60 px-1.5 py-0.5 rounded border border-cyan-500/30">@$1</span>');
    },

    async getPostComments(postId) {
        if (!supabaseClient) return [];
        try {
            const { data, error } = await supabaseClient
                .from('feed_comments')
                .select(`
                    *,
                    author:profiles(id, nom_complet, pseudo, avatar_url),
                    likes:feed_comment_likes(id, user_id)
                `)
                .eq('post_id', postId)
                .order('created_at', { ascending: true });
            if (error) throw error;
            return data || [];
        } catch (e) {
            console.error('Erreur getPostComments:', e);
            return [];
        }
    },

    async addPostComment(postId, content, parentId = null) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");
        const session = await CDCIAuth.getSession();
        if (!session) throw new Error("Non connecté");

        const { data, error } = await supabaseClient
            .from('feed_comments')
            .insert([{
                post_id: postId,
                parent_id: parentId,
                author_id: session.user.id,
                content: content
            }])
            .select()
            .single();

        if (error) throw error;

        // Notifier auteur post, auteur commentaire parent, et tags @pseudo
        if (parentId) {
            const { data: parentComm } = await supabaseClient.from('feed_comments').select('author_id').eq('id', parentId).single();
            if (parentComm) {
                await CDCINotifications.createNotification({
                    userId: parentComm.author_id,
                    actorId: session.user.id,
                    type: 'REPLY',
                    referenceId: postId,
                    content: 'a répondu à votre commentaire.'
                });
            }
        } else {
            const { data: postData } = await supabaseClient.from('feed_posts').select('author_id').eq('id', postId).single();
            if (postData) {
                await CDCINotifications.createNotification({
                    userId: postData.author_id,
                    actorId: session.user.id,
                    type: 'COMMENT',
                    referenceId: postId,
                    content: 'a commenté votre publication.'
                });
            }
        }

        const mentionMatches = content.match(/@([a-zA-Z0-9_.-]+)/g);
        if (mentionMatches && mentionMatches.length > 0) {
            const pseudos = mentionMatches.map(m => m.substring(1));
            const { data: taggedUsers } = await supabaseClient
                .from('profiles')
                .select('id, pseudo')
                .in('pseudo', pseudos);

            if (taggedUsers) {
                for (const tu of taggedUsers) {
                    await CDCINotifications.createNotification({
                        userId: tu.id,
                        actorId: session.user.id,
                        type: 'TAG',
                        referenceId: postId,
                        content: 'vous a mentionné dans un commentaire.'
                    });
                }
            }
        }

        return data;
    },

    async toggleCommentLike(commentId) {
        if (!supabaseClient) return;
        const session = await CDCIAuth.getSession();
        if (!session) return;
        const userId = session.user.id;

        const { data: existing } = await supabaseClient
            .from('feed_comment_likes')
            .select('id')
            .eq('comment_id', commentId)
            .eq('user_id', userId)
            .single();

        if (existing) {
            await supabaseClient.from('feed_comment_likes').delete().eq('id', existing.id);
        } else {
            await supabaseClient.from('feed_comment_likes').insert([{ comment_id: commentId, user_id: userId }]);
            const { data: commData } = await supabaseClient.from('feed_comments').select('author_id, post_id').eq('id', commentId).single();
            if (commData) {
                await CDCINotifications.createNotification({
                    userId: commData.author_id,
                    actorId: userId,
                    type: 'LIKE_COMMENT',
                    referenceId: commData.post_id,
                    content: 'a aimé votre commentaire.'
                });
            }
        }
    },

    async reportPost(postId, reason) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");
        const session = await CDCIAuth.getSession();
        if (!session) throw new Error("Non connecté");

        const { data, error } = await supabaseClient
            .from('feed_reports')
            .insert([{
                post_id: postId,
                reporter_id: session.user.id,
                reason: reason
            }]);

        if (error) throw error;
        return data;
    },

    async deletePost(postId) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");
        const session = await CDCIAuth.getSession();
        if (!session) throw new Error("Non connecté");

        const { error } = await supabaseClient
            .from('feed_posts')
            .delete()
            .eq('id', postId);

        if (error) throw error;
    }
};

// ============================================================================
// MODULE NOTIFICATIONS EN TEMPS RÉEL (CDCINotifications)
// ============================================================================
const CDCINotifications = {
    async createNotification({ userId, actorId, type, referenceId, content }) {
        if (!supabaseClient || !userId || !actorId || userId === actorId) return;
        try {
            await supabaseClient.from('notifications').insert([{
                user_id: userId,
                actor_id: actorId,
                type: type,
                reference_id: referenceId,
                content: content
            }]);
        } catch (e) {
            console.error('Erreur createNotification:', e);
        }
    },

    async getNotifications() {
        if (!supabaseClient) return [];
        const session = await CDCIAuth.getSession();
        if (!session) return [];
        try {
            const { data, error } = await supabaseClient
                .from('notifications')
                .select(`
                    *,
                    actor:profiles!actor_id(id, nom_complet, pseudo, avatar_url)
                `)
                .eq('user_id', session.user.id)
                .order('created_at', { ascending: false })
                .limit(30);
            if (error) throw error;
            return data || [];
        } catch (e) {
            console.error('Erreur getNotifications:', e);
            return [];
        }
    },

    async getUnreadCount() {
        if (!supabaseClient) return 0;
        const session = await CDCIAuth.getSession();
        if (!session) return 0;
        try {
            const { count, error } = await supabaseClient
                .from('notifications')
                .select('*', { count: 'exact', head: true })
                .eq('user_id', session.user.id)
                .eq('is_read', false);
            if (error) throw error;
            return count || 0;
        } catch (e) {
            console.error('Erreur getUnreadCount notifications:', e);
            return 0;
        }
    },

    async markAllAsRead() {
        if (!supabaseClient) return;
        const session = await CDCIAuth.getSession();
        if (!session) return;
        try {
            await supabaseClient
                .from('notifications')
                .update({ is_read: true })
                .eq('user_id', session.user.id)
                .eq('is_read', false);
        } catch (e) {
            console.error('Erreur markAllAsRead:', e);
        }
    },

    subscribeToNotifications(currentUserId, onNewNotificationCallback) {
        if (!supabaseClient) return null;
        return supabaseClient
            .channel('public:notifications')
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'notifications',
                    filter: `user_id=eq.${currentUserId}`
                },
                (payload) => {
                    if (onNewNotificationCallback) onNewNotificationCallback(payload.new);
                }
            )
            .subscribe();
    }
};

// ============================================================================
// MODULE ADMIN MODÉRATION & PARAMÈTRES (CDCIAdmin)
// ============================================================================
const CDCIAdmin = {
    async getServiceTarifsSettings() {
        if (!supabaseClient) return "";
        try {
            const { data, error } = await supabaseClient
                .from('admin_settings')
                .select('value')
                .eq('key', 'welcome_services_tarifs')
                .single();
            if (error) return "";
            return data ? data.value : "";
        } catch (e) {
            return "";
        }
    },

    async updateServiceTarifsSettings(textValue) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");
        const { data, error } = await supabaseClient
            .from('admin_settings')
            .upsert([{ key: 'welcome_services_tarifs', value: textValue, updated_at: new Date().toISOString() }]);
        if (error) throw error;
        return data;
    },

    async approveAccountOnly(appId, userId, userEmail = null) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");

        // 1. Mettre à jour le statut du compte dans profiles -> active (par ID et par e-mail)
        if (userId && userId !== 'undefined' && userId !== 'null') {
            const { error: pErr1 } = await supabaseClient
                .from('profiles')
                .update({ statut_compte: 'active' })
                .eq('id', userId);
            if (pErr1) console.warn("Avertissement maj profile par ID:", pErr1);
        }

        if (userEmail) {
            const { error: pErr2 } = await supabaseClient
                .from('profiles')
                .update({ statut_compte: 'active' })
                .eq('email', userEmail);
            if (pErr2) console.warn("Avertissement maj profile par Email:", pErr2);
        }

        // 2. Mettre à jour la candidature -> APPROVED
        const { error: appErr } = await supabaseClient
            .from('membership_applications')
            .update({ status: 'APPROVED' })
            .eq('id', appId);

        if (appErr) throw appErr;
    },

    async sendTarifsMessageToUser(userId) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");
        if (!userId || userId === 'undefined' || userId === 'null') {
            throw new Error("Identifiant membre introuvable pour l'envoi du message.");
        }

        const tarifsText = await this.getServiceTarifsSettings();
        if (!tarifsText) throw new Error("Aucun texte de tarifs configuré dans le panel admin.");

        const session = await CDCIAuth.getSession();
        const adminSenderId = session ? session.user.id : userId;

        const { data, error } = await supabaseClient.from('messages').insert([{
            sender_id: adminSenderId,
            receiver_id: userId,
            content: tarifsText
        }]);

        if (error) throw error;
        return data;
    },

    async approveApplication(appId, userId, userEmail = null) {
        await this.approveAccountOnly(appId, userId, userEmail);
        if (userId && userId !== 'undefined' && userId !== 'null') {
            try {
                await this.sendTarifsMessageToUser(userId);
            } catch (e) {
                console.warn("Envoi automatique tarifs omis:", e);
            }
        }
    },

    async rejectApplication(appId, userId) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");

        await supabaseClient.from('profiles').update({ statut_compte: 'rejected' }).eq('id', userId);
        await supabaseClient.from('membership_applications').update({ status: 'REJECTED' }).eq('id', appId);
    },

    async getMessageReports() {
        if (!supabaseClient) return [];
        try {
            const { data, error } = await supabaseClient
                .from('message_reports')
                .select(`
                    *,
                    reporter:profiles!reporter_id(id, nom_complet, pseudo, email),
                    reported:profiles!reported_user_id(id, nom_complet, pseudo, email, blocked_recipient_ids, statut_compte)
                `)
                .eq('status', 'PENDING')
                .order('created_at', { ascending: false });
            if (error) throw error;
            return data || [];
        } catch (e) {
            console.error('Erreur getMessageReports:', e);
            return [];
        }
    },

    async getPendingLibrarySubmissions() {
        if (!supabaseClient) return [];
        try {
            const { data, error } = await supabaseClient
                .from('academic_library')
                .select('*')
                .eq('status', 'PENDING')
                .order('created_at', { ascending: false });
            if (error) throw error;
            return data || [];
        } catch (e) {
            console.error('Erreur getPendingLibrarySubmissions:', e);
            return [];
        }
    },

    async approveLibraryPublication(pubId) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");
        const { error } = await supabaseClient
            .from('academic_library')
            .update({ status: 'APPROVED' })
            .eq('id', pubId);
        if (error) throw error;
    },

    async requestChangesLibraryPublication(pubId, feedback) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");
        const { error } = await supabaseClient
            .from('academic_library')
            .update({ status: 'CHANGES_REQUESTED', admin_feedback: feedback })
            .eq('id', pubId);
        if (error) throw error;
    },

    async rejectLibraryPublication(pubId) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");
        const { error } = await supabaseClient
            .from('academic_library')
            .update({ status: 'REJECTED' })
            .eq('id', pubId);
        if (error) throw error;
    },

    async getLibraryOrders() {
        if (!supabaseClient) return [];
        try {
            const { data, error } = await supabaseClient
                .from('library_orders')
                .select(`
                    *,
                    user:profiles!user_id(id, nom_complet, pseudo, email),
                    publication:academic_library!publication_id(id, title, author_name, pdf_url)
                `)
                .eq('status', 'PENDING')
                .order('created_at', { ascending: false });
            if (error) throw error;
            return data || [];
        } catch (e) {
            console.error('Erreur getLibraryOrders:', e);
            return [];
        }
    },

    async fulfillLibraryOrder(orderId) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");
        const { error } = await supabaseClient
            .from('library_orders')
            .update({ status: 'FULFILLED' })
            .eq('id', orderId);
        if (error) throw error;
    },

    async restrictHarasserRecipient(reportId, harasserId, victimId) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");

        // Récupérer la liste existante des destinataires bloqués du harceleur
        const { data: harasserProfile } = await supabaseClient
            .from('profiles')
            .select('blocked_recipient_ids')
            .eq('id', harasserId)
            .single();

        let currentList = harasserProfile?.blocked_recipient_ids || [];
        if (!Array.isArray(currentList)) currentList = [];

        if (!currentList.includes(victimId)) {
            currentList.push(victimId);
        }

        // Mettre à jour le profil du harceleur
        const { error: profErr } = await supabaseClient
            .from('profiles')
            .update({ blocked_recipient_ids: currentList })
            .eq('id', harasserId);

        if (profErr) throw profErr;

        // Clôturer le signalement
        await supabaseClient
            .from('message_reports')
            .update({ status: 'RESOLVED_RESTRICTED' })
            .eq('id', reportId);
    },

    async banUserAccount(reportId, harasserId) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");

        // Suspendre le compte dans profiles
        const { error: profErr } = await supabaseClient
            .from('profiles')
            .update({ statut_compte: 'blocked' })
            .eq('id', harasserId);

        if (profErr) throw profErr;

        if (reportId) {
            await supabaseClient
                .from('message_reports')
                .update({ status: 'RESOLVED_BANNED' })
                .eq('id', reportId);
        }
    },

    async dismissMessageReport(reportId) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");
        await supabaseClient.from('message_reports').update({ status: 'DISMISSED' }).eq('id', reportId);
    },

    async getFeedReports() {
        if (!supabaseClient) return [];
        try {
            const { data, error } = await supabaseClient
                .from('feed_reports')
                .select(`
                    *,
                    reporter:profiles!reporter_id(id, nom_complet, pseudo),
                    post:feed_posts(*)
                `)
                .eq('status', 'PENDING')
                .order('created_at', { ascending: false });
            if (error) throw error;
            return data || [];
        } catch (e) {
            console.error('Erreur getFeedReports:', e);
            return [];
        }
    },

    async deleteFeedPost(postId, reportId) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");
        await supabaseClient.from('feed_posts').delete().eq('id', postId);
        if (reportId) {
            await supabaseClient.from('feed_reports').update({ status: 'RESOLVED_DELETED' }).eq('id', reportId);
        }
    },

    async dismissFeedReport(reportId) {
        if (!supabaseClient) throw new Error("Supabase non initialisé");
        await supabaseClient.from('feed_reports').update({ status: 'DISMISSED' }).eq('id', reportId);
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
                    <a href="bibliotheque.html" class="px-3 py-2 rounded-lg text-sm font-medium transition-colors ${currentPage === 'bibliotheque.html' ? 'bg-indigo-600/30 text-cyan-300 border border-indigo-500/30' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}">Bibliothèque</a>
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
            <a href="bibliotheque.html" class="block px-3 py-2 rounded-lg text-base font-medium text-slate-300 hover:bg-slate-800 hover:text-white">Bibliothèque</a>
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
        let profile = await CDCIAuth.getUserProfile(userId);

        if (!profile) {
            // Auto-créer le profil pour les anciens membres existants dans Auth mais sans ligne profiles
            const { data: newProf } = await supabaseClient
                .from('profiles')
                .upsert([{
                    id: userId,
                    email: authData.user.email,
                    nom_complet: authData.user.user_metadata?.nom_complet || authData.user.email.split('@')[0],
                    pseudo: authData.user.user_metadata?.pseudo || authData.user.email.split('@')[0],
                    statut_compte: 'active',
                    role: 'member'
                }])
                .select()
                .single();
            profile = newProf;
        }

        if (profile && (!profile.statut_compte || profile.statut_compte === 'null')) {
            await supabaseClient.from('profiles').update({ statut_compte: 'active' }).eq('id', userId);
            profile.statut_compte = 'active';
        }

        if (!profile || (profile.statut_compte !== 'active' && profile.role !== 'admin' && profile.role !== 'cell_lead')) {
            if (profile && (profile.statut_compte === 'pending_verification' || profile.statut_compte === 'pending')) {
                window.location.href = 'dashboard.html';
                return;
            }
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
