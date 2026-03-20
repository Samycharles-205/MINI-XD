import Baileys, { 
    DisconnectReason, 
    useMultiFileAuthState, 
    fetchLatestBaileysVersion, 
    makeCacheableSignalKeyStore
} from '@whiskeysockets/baileys';
const makeWASocket = (Baileys as any).default || Baileys;
const makeInMemoryStore = (Baileys as any).makeInMemoryStore || (makeWASocket as any).makeInMemoryStore;
import { Boom } from '@hapi/boom';
import pino from 'pino';
import fs from 'fs';
import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';

const logger = pino({ level: 'silent' });
const store = makeInMemoryStore({ logger });

const app = express();
const PORT = 3000;
let sock: any = null;
const settings = {
    antibot: false,
    antifake: false,
    antimention: false
};

// Express Server Setup
app.get('/api/status', (req: Request, res: Response) => {
    res.json({ 
        status: sock?.user ? 'online' : (sock ? 'connecting' : 'offline'),
        user: sock?.user,
        settings: settings
    });
});

// Start listening immediately
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dashboard running on http://localhost:${PORT}`);
});

// Vite Middleware or Static Files
const distPath = path.join(process.cwd(), 'dist');
if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
    });
} else {
    createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
    }).then(vite => {
        app.use(vite.middlewares);
    });
}

async function startBot() {
    try {
        // eslint-disable-next-line react-hooks/rules-of-hooks
        const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');
        const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: [2, 3000, 1015901307], isLatest: true }));

        sock = makeWASocket({
            version,
            printQRInTerminal: true,
            auth: {
                creds: state.creds,
                keys: makeCacheableSignalKeyStore(state.keys, logger),
            },
            logger,
            generateHighQualityLinkPreview: true,
        });

        store.bind(sock.ev);

        sock.ev.on('creds.update', saveCreds);

        sock.ev.on('connection.update', (update: any) => {
            const { connection, lastDisconnect } = update;
            if (connection === 'close') {
                const shouldReconnect = (lastDisconnect?.error as Boom)?.output?.statusCode !== DisconnectReason.loggedOut;
                if (shouldReconnect) {
                    setTimeout(() => startBot(), 5000);
                }
            } else if (connection === 'open') {
                console.log('Bot is online!');
                setInterval(() => {
                    sock?.sendPresenceUpdate('available');
                }, 30000);
            }
        });

        sock.ev.on('group-participants.update', async (update: any) => {
            const { id, participants, action } = update;
            try {
                const groupMetadata = await sock.groupMetadata(id);
                
                for (const participant of participants) {
                    const ppUrl = await sock.profilePictureUrl(participant, 'image').catch(() => 'https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_960_720.png');
                    const username = participant.split('@')[0];
                    
                    const contextInfo = {
                        forwardingScore: 999,
                        isForwarded: true,
                        forwardedNewsletterMessageInfo: {
                            newsletterJid: '120363233543482067@newsletter',
                            serverMessageId: 100,
                            newsletterName: 'MINI-XD BOT'
                        }
                    };

                    if (action === 'add') {
                        if (settings.antifake && (participant.startsWith('1') || participant.startsWith('44'))) {
                            await sock.sendMessage(id, { text: `*Anti-Fake détecté ! @${username} a été retiré.*`, mentions: [participant] });
                            await sock.groupParticipantsUpdate(id, [participant], 'remove');
                            continue;
                        }

                        const welcomeMessage = `*Bienvenue @${username} dans ${groupMetadata.subject} ! 🌟🚀*`;
                        
                        await sock.sendMessage(id, { 
                            image: { url: ppUrl || 'https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_960_720.png' },
                            caption: welcomeMessage,
                            mentions: [participant],
                            contextInfo
                        });
                    } else if (action === 'remove') {
                        const goodbyeMessage = `*Aurevoir @${username} tu vas nous manqués ou pas 🥹🚀*`;
                        
                        await sock.sendMessage(id, { 
                            image: { url: ppUrl || 'https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_960_720.png' },
                            caption: goodbyeMessage,
                            mentions: [participant],
                            contextInfo
                        });
                    }
                }
            } catch (e) {
                console.error('Error in group-participants.update:', e);
            }
        });

        sock.ev.on('messages.upsert', async (m: any) => {
            if (m.type !== 'notify') return;
            const msg = m.messages[0];
            if (!msg.message || msg.key.fromMe) return;

            const from = msg.key.remoteJid!;
            const isGroup = from.endsWith('@g.us');
            const sender = msg.key.participant || msg.key.remoteJid!;
            const text = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
            const command = text.trim().split(/ +/)[0].toLowerCase();

            const contextInfo = {
                forwardingScore: 999,
                isForwarded: true,
                forwardedNewsletterMessageInfo: {
                    newsletterJid: '120363233543482067@newsletter',
                    serverMessageId: 100,
                    newsletterName: 'MINI-XD BOT'
                }
            };

            if (settings.antibot && msg.key.id?.startsWith('BAE5') && isGroup) {
                await sock.sendMessage(from, { delete: msg.key });
                return;
            }

            if (settings.antimention && (text.includes('@all') || text.includes('@everyone')) && isGroup) {
                await sock.sendMessage(from, { delete: msg.key });
                return;
            }

            if (command === 'ping') {
                await sock.sendMessage(from, { text: 'Pong! 🏓' });
            }

            if (command === 'info') {
                let target = sender;
                if (isGroup && msg.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0]) {
                    target = msg.message.extendedTextMessage.contextInfo.mentionedJid[0];
                }
                
                const ppUrl = await sock.profilePictureUrl(target, 'image').catch(() => 'https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_960_720.png');
                const infoText = `*✨ INFORMATIONS COMPTE ✨*\n\n👤 *Nom:* @${target.split('@')[0]}\n📱 *Numéro:* ${target.split('@')[0]}\n🔗 *Lien:* https://wa.me/${target.split('@')[0]}`;
                
                await sock.sendMessage(from, { 
                    image: { url: ppUrl || 'https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_960_720.png' },
                    caption: infoText,
                    mentions: [target],
                    contextInfo
                });
            }

            if (command === 'antibot') {
                settings.antibot = !settings.antibot;
                await sock.sendMessage(from, { text: `*Anti-Bot est maintenant ${settings.antibot ? 'ACTIVÉ ✅' : 'DÉSACTIVÉ ❌'}*` });
            }

            if (command === 'antifake') {
                settings.antifake = !settings.antifake;
                await sock.sendMessage(from, { text: `*Anti-Fake est maintenant ${settings.antifake ? 'ACTIVÉ ✅' : 'DÉSACTIVÉ ❌'}*` });
            }

            if (command === 'antimention') {
                settings.antimention = !settings.antimention;
                await sock.sendMessage(from, { text: `*Anti-Mention est maintenant ${settings.antimention ? 'ACTIVÉ ✅' : 'DÉSACTIVÉ ❌'}*` });
            }
        });
    } catch (error) {
        console.error('Error starting bot:', error);
        setTimeout(() => startBot(), 10000);
    }
}

startBot();
