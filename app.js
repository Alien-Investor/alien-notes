"use strict";
/* app.js — Alien Notes. Grundgerüst aus dem App-Design-Kit (KIT-Abschnitte unverändert), Sentinel-Region und App-Logik aus Alien Pass v1.8.
   Synchron im <head> laden (Theme-Init vor dem ersten Render). CSP: script-src 'self' 'wasm-unsafe-eval' OHNE 'unsafe-inline' →
   KEINE Inline-Handler, auch nicht in erzeugtem Markup; alles über data-action/-arg/-change/-input/-enter/-showpass + Delegation unten.
   Nutzerdaten NUR per textContent/createElement ins DOM, nie per innerHTML. */

/* ===== KIT: Theme vor dem ersten Render (Schlüssel markenweit geteilt) ===== */
(function(){ try{ if(localStorage.getItem('alien-theme')==='soft') document.documentElement.setAttribute('data-theme','soft'); }catch(_){} })();
// Schriftgröße (v1.1 Punkt 7): drei Stufen als Gerätevorgabe wie das Theme — html[data-font=l|xl] skaliert die Wurzelschrift (alles in rem), nie in der Datei
const FONT_KEY='ai-notes-font', FONT_SIZES=['m','l','xl'];
(function(){ try{ const f=localStorage.getItem(FONT_KEY); if(f==='l'||f==='xl') document.documentElement.setAttribute('data-font',f); }catch(_){} })();

/* ============================================================
   Alien Notes — Offline-Notizen-App. Alles client-side,
   kein Netz, kein Tracking. Schwester von Alien Pass.
   ============================================================ */
const LS_KEY = 'ai-notes-vault';
const LANG_KEY = 'ai-notes-lang';
const APP_VERSION = '1.16';   // Anzeige in den Einstellungen; muss VERSION_NAME entsprechen (build-www.sh setzt es aus VERSION, roundtrip-test.mjs prüft es)

/* ===== KIT: i18n — Deutsch ist Quelle im HTML (data-i18n / data-i18n-html / data-i18n-ph), Englisch im I18N-Dict,
   dynamische Texte per tr(key,{params}) aus T {de,en}. ===== */
const I18N = {
  "tagline":"Notes · local & encrypted · offline",
  "setup.title":"Set up notes",
  "setup.intro":"Choose a strong passphrase. It encrypts all notes right on this device (Argon2id + AES-256-GCM). <strong>There is no backdoor and no reset</strong> — forget the passphrase and the notes are gone.",
  "lbl.passphrase":"Passphrase",
  "setup.ph1":"min. 12 characters, better a word sequence",
  "setup.repeat":"Repeat passphrase",
  "setup.suggest":"Suggest passphrase (6 dice words)",
  "setup.kdf":"Key derivation (Argon2id)",
  "setup.kdfLight":"Light — 32 MiB (older devices)",
  "setup.kdfStd":"Standard — 64 MiB",
  "setup.kdfStrong":"Strong — 128 MiB",
  "setup.create":"Create notes",
  "lock.title":"Unlock notes",
  "lock.unlock":"Unlock",
  "totp.title":"Second factor","totp.intro":"Enter the current 6-digit code from your <strong>Aegis 2FA manager</strong>.","totp.confirm":"Confirm",
  "btn.cancel":"Cancel",
  "tab.list":"Notes","tab.add":"New","tab.backup":"Backup","tab.settings":"Settings",
  "list.search":"Search notes …",
  "list.newTitle":"New note","aria.help":"Help / manual","aria.catPick":"Choose category","aria.cats":"Categories","f.hideTitle":"The list shows only the title","md.cheatTitle":"Markdown cheat sheet",
  "trash.title":"Trash",
  "trash.intro":"Deleted notes stay here for <strong>30 days</strong> and can be brought back, at most <strong>200</strong> at a time — once the trash is full, every further deletion destroys the oldest one straight away. After that the content is erased for good on the next unlock; the deletion marker for syncing remains until a year after the deletion. <strong>While a note sits here it is also part of every backup of this device.</strong> “Delete permanently” destroys it right away. <strong>The trash is device-local:</strong> the deletion travels to your other devices when merging, the content does not — you can only restore where you deleted.",
  "trash.back":"Back to the notes",
  "trash.emptyBtn":"Empty trash",
  "type.text":"Note","type.list":"Checklist","type.sketch":"Sketch",
  "sk.tool":"Tool","sk.stroke":"Stroke","sk.eraser":"Eraser","sk.more":"More","sk.clear":"Clear all","sk.canvas":"Drawing area",
  "sk.t0":"Freehand","sk.t1":"Line","sk.t2":"Arrow","sk.t3":"Rectangle","sk.t4":"Ellipse","sk.t5":"Triangle","sk.t6":"Hexagon",
  "sk.w0":"Thin","sk.w1":"Medium","sk.w2":"Thick","sk.solid":"Solid","sk.dashed":"Dashed","sk.c0":"Cyan","sk.c1":"Yellow","sk.c2":"Red","sk.c3":"White",
  "f.title":"Title","f.titlePh":"Title (empty = first line of the text)",
  "f.cat":"Category","f.catPh":"e.g. Private, Work, Ideas — empty = none",
  "md.edit":"Text","md.view":"Preview",
  "f.body":"Text","f.bodyPh":"Write here …",
  "f.items":"Entries","f.itemAdd":"+ Line","f.sortDone":"Done to the bottom","f.resetDone":"Clear ticks","f.date":"Insert date",
  "cheat.title":"Markdown cheat sheet","cheat.hint":"type this › looks like this","cheat.hSrc":"# Heading","cheat.h":"Heading",
  "cheat.bSrc":"**bold**","cheat.b":"bold","cheat.iSrc":"*italic*","cheat.i":"italic","cheat.lSrc":"- item","cheat.l":"• item",
  "cheat.nSrc":"1. first","cheat.n":"1. first","cheat.cSrc":"- [ ] open","cheat.c":"open","cheat.dSrc":"- [x] done","cheat.d":"done",
  "cheat.codeSrc":"`code`","cheat.code":"code","cheat.example":"Insert example",
  "f.fav":"Favourite","f.hide":"No preview","f.pinned":"Pin to the top","f.md":"Markdown preview",
  "ed.done":"Done","ed.copy":"Copy","ed.file":"As file","ed.delete":"Delete",
  "bk.title":"Encrypted backup",
  "bk.intro":"The <code>.notes</code> file holds all notes <strong>encrypted</strong> (Argon2id + AES-256-GCM) — it only opens with the passphrase. Sync it between devices e.g. via Syncthing. The backup is always encrypted — “As file” in the editor, by contrast, saves a single note unencrypted.",
  "bk.export":"Create backup (.notes)",
  "bk.importTitle":"Import backup (merge)",
  "sn.title":"Import from Standard Notes","sn.pick":"Choose backup file","list.selTitle":"Select several notes","sel.all":"All","sel.none":"None","sel.trash":"Trash","sel.cat":"Category…","sel.cancel":"Cancel",
  "sn.intro":"Reads a <strong>decrypted</strong> Standard Notes backup — the downloaded ZIP directly, or the file <code>Standard Notes Backup and Import File.txt</code> from it. Plain, Markdown, code, checklist, rich-text and Super notes become notes and checklists, the first tag becomes the category, the trash stays the trash. <strong>Authenticator entries are never imported</strong> (2FA secrets belong in Aegis). A confirmation shows what arrives before anything is written. <strong>Delete the decrypted file afterwards</strong> — it is plain text.",
  "help.hSn":"Moving from Standard Notes",
  "help.pSn":"In Standard Notes open Preferences and under <strong>Backups</strong> › “Data backups” choose <strong>Decrypted</strong>, then <strong>Download backup</strong>. Under Backup › “Import from Standard Notes” pick the downloaded ZIP directly (the app reads only the file <code>Standard Notes Backup and Import File.txt</code> inside it) or that file itself. Plain, Markdown, code and rich-text notes become text notes (Markdown with the Markdown view on), Super notes are translated into the small Markdown subset (tables as text lines, images and files as placeholders), checklists become checklists. The first tag becomes the category (“Parent/Child” for nested tags), pinned stays pinned, starred becomes a favourite, the trash lands in the trash as far as there is room (fresh 30-day period). <strong>Never imported:</strong> Authenticator entries (2FA secrets — move them to Aegis by hand), spreadsheets, files. A second import of the same backup does not create duplicates; the newer version of a note wins. <strong>Afterwards delete the decrypted backup and the ZIP</strong> — they contain all notes in plain text.",
  "bk.importIntro":"Merges a <code>.notes</code> file into these notes: per note the <strong>newer change</strong> wins, deletions are applied. The file may use a different passphrase — your local one stays unchanged.",
  "bk.pick":"Choose .notes file","bk.filePass":"Passphrase of the file","bk.doImport":"Merge",
  "set.secTitle":"Locking","set.autolock":"Lock after inactivity","set.off":"Off",
  "set.al1":"1 minute","set.al2":"2 minutes","set.al5":"5 minutes","set.al15":"15 minutes",
  "set.bgLock":"Lock in background after","set.bg0":"immediately","set.bg60":"1 minute","set.bg300":"5 minutes","set.bg1800":"30 minutes","set.bgNever":"never",
  "set.lockNote":"By default the app does not lock after inactivity, and in the background only after 30 minutes. The background lock applies when you return after the chosen time; until then the key stays in memory. “Never” honestly means: no lock on return either — the key stays until the system ends the process or you quit the app; the file on the device is always encrypted anyway. Changes in the editor are saved as you type, before locking.",
  "set.clip":"Clear clipboard after","set.c15":"15 seconds","set.c30":"30 seconds","set.c60":"1 minute","set.cOff":"only on lock (off)",
  "set.clipNote":"Notes are not always secret, so this can be switched off. In the Android app copied text is flagged as “sensitive” — the system preview then hides it (Android 13+). The app clears the clipboard after the chosen time — also in the background, as long as Android has not frozen the app (usually after the second app switch); at the latest when you return to the app and when it locks. Exception: with “Lock in background: immediately” the copied item stays until the chosen time runs out, so you can still paste it into another app; the key itself is gone immediately. From Android 13 the system additionally clears the clipboard after about an hour, older versions do not.",
  "set.lockNow":"Lock now",
  "set.totpTitle":"Aegis hurdle (TOTP on unlock)",
  "set.totpOffIntro":"Extra hurdle on unlock: after the passphrase a 6-digit code from <strong>Aegis</strong> is required. <strong>Honestly:</strong> the key lives inside the notes file itself — whoever has the file <em>and</em> the passphrase does not need the code. The hurdle helps against someone who peeked at your passphrase and holds your unlocked phone.",
  "set.totpEnable":"Enable hurdle",
  "set.totpSetup1":"Add in <strong>Aegis</strong> — without a camera: “Copy key”, then in Aegis “Add entry manually”, choose type <em>TOTP</em> and paste. Or copy the otpauth link and import it there.",
  "set.copyKey":"Copy key","set.otpauth":"Copy otpauth link",
  "set.totpSetup3":"Aegis now shows a 6-digit code. Enter it to confirm:","set.activate":"Activate",
  "set.totpOnText":"Hurdle active. Unlocking additionally asks for an Aegis code. It applies only to this app on this device — backups do not carry it.","set.totpDisable":"Disable hurdle",
  "lock.bio":"Unlock with fingerprint",
  "lock.pinLabel":"PIN","lock.pinUnlock":"Unlock with PIN","lock.orPass":"… or unlock with the passphrase:",
  "set.pinTitle":"Quick unlock with a PIN (until you quit)",
  "set.pinOffIntro":"After a lock through inactivity or the background a PIN is enough instead of the passphrase — until the app is quit, at most 24 hours. <strong>Honestly:</strong> the PIN never protects the notes file: six digits are a tiny search space; with the file's Argon2 parameters an ordinary CPU tries them all in a few hours, a single graphics card in roughly ten minutes — never enough to protect the file, each extra digit only multiplies the effort by ten. It only protects a copy of the data key that stays in memory when locking, wrapped under the PIN; none of it is ever stored. With a PIN, “locked” therefore no longer means “key wiped from memory”: whoever can read the memory of the running program holds the wrapped key and can guess the PIN offline — the three attempts are a rule in the code, not a cryptographic limit. Three wrong attempts discard the PIN, so do a passphrase change, the end of the 24 hours and quitting the app. “Lock now” (Ctrl+L) is the bolt: the passphrase once, afterwards the PIN applies again. If you share the computer with others or have unencrypted swap, leave the PIN off.",
  "set.pinNew":"PIN (6–12 digits)","set.pinRep":"Repeat PIN","set.pinPass":"Passphrase to confirm","set.pinEnable":"Set up PIN",
  "set.pinOnText":"Active. After a lock the PIN is enough — until the app is quit, at most 24 hours. “Lock now” (Ctrl+L) asks for the passphrase once, afterwards the PIN applies again. Three wrong attempts, a passphrase change, the end of the 24 hours or quitting the app discard it. Nothing of it is stored; the notes file stays unchanged.",
  "set.pinDisable":"Discard PIN",
  "d.pick":"Select a note on the left or create a new one",
  "help.hDesk":"Desktop version (Linux)",
  "help.lDesk":"<li><strong>No network — enforced by the system:</strong> the desktop app runs as a Flatpak without network permission; inside the sandbox there is no connection to the outside. On top of that the app itself blocks every connection. Check: <code>flatpak info --show-permissions org.alieninvestor.notes</code> — there is no <code>network</code>.</li><li><strong>Notes file:</strong> <code>~/.var/app/org.alieninvestor.notes/data/alien-notes/notes.ainv</code> — encrypted, readable only by you, rewritten completely on every change (never half-written). The app sees no other files: backup, import and “As file” go through the system file dialog, which only grants the chosen file.</li><li><strong>Clipboard:</strong> copied notes are marked as a password for KDE — Klipper keeps them out of its history. Other clipboard managers may ignore the mark. The app clears the clipboard after the set time, also in the background, on lock and on quit, but only if its own copy is still there. The same applies to text you select in the app, with mouse or keyboard, including Tab into a filled passphrase field (on Linux instantly pasteable with a middle click). Klipper can mirror every copy into this middle-click selection as well (setting “Keep the selection and clipboard the same”) — the app clears it there too. Selected text does not carry the KDE mark: if Klipper is set to keep the selection in its history, turn that off. Ctrl+C and Ctrl+X in the app copy like the copy button.</li><li><strong>Syncing with the phone:</strong> on the phone “Create backup” into a Syncthing folder, on the desktop import it under Backup — and the other way round. See “Backup &amp; Sync”.</li><li><strong>Locking:</strong> after inactivity and when the window has been minimised or hidden for longer than the chosen time — with “immediately” right when minimising (setting “Lock in background”; “background” here means minimised or hidden; switching to another window does not count, but it clears typed passphrases and PINs). On <strong>screen lock and suspend the desktop app does not lock by itself</strong> — inside the Flatpak it is not told. So use the system lock and, if you want, a short inactivity lock; Ctrl+L locks immediately.</li><li><strong>Keyboard:</strong> Ctrl+F search, Ctrl+N new note, Ctrl+S finish the note (save and close), Ctrl+Z / Ctrl+Shift+Z undo / redo in the open note, Ctrl+A only selects the content of a filled-in field or, in the Markdown view, the open note, Ctrl+L lock, Esc closes. From about 1000 pixels window width, list and note sit side by side.</li><li><strong>Honest limits:</strong> the desktop app ships its own browser engine (Electron) — security updates for it only arrive with a new app version, not through the system. No protection against screenshots (Linux has no way to block them). Under X11 every running program can read keyboard and clipboard; Wayland separates programs better. No fingerprint.</li>",
  "help.hPin":"Quick unlock with a PIN (desktop)",
  "help.pPin":"Optionally a PIN replaces the passphrase after a lock (Settings › Quick unlock with a PIN). <strong>How it works:</strong> when you set it up, the app wraps a copy of the data key under a key derived from your PIN (Argon2id, same parameters as the notes file) and keeps that copy <em>in memory only</em>. A lock through inactivity or the background clears the session as before, but that wrapped copy stays; the PIN opens it again. Nothing of it is written to disk, the notes file stays unchanged and backups carry none of it. Quitting the app removes the copy, and after 24 hours at the latest the app discards it itself: the next start asks for the passphrase. <strong>What it costs:</strong> six digits are a tiny search space. With the file's Argon2 parameters an ordinary CPU tries them all in a few hours, a single graphics card in roughly ten minutes — never enough to protect the file, each extra digit only multiplies the effort by ten. The PIN only protects that copy in memory. With a PIN, “locked” therefore no longer means “key wiped from memory”: whoever can read the memory of the running program holds the wrapped key and can try PINs offline — the three attempts are a rule in the code, not a cryptographic limit. <strong>What discards the PIN:</strong> three wrong attempts, a passphrase change, deleting the notes, a swapped notes file or an altered key section (if only the content is damaged or the file cannot be read, the app says so and keeps the PIN), the end of the 24 hours, and quitting the app. After that only the passphrase opens the notes; you can set up a new PIN in Settings. <strong>The deliberate bolt:</strong> “Lock now” (Ctrl+L) keeps the PIN but demands the passphrase once — afterwards the PIN applies again. If you share the computer with others or have unencrypted swap, leave the PIN off.",
  "set.bioTitle":"Fingerprint unlock (Android)",
  "set.bioOffIntro":"Unlocks the notes with the device fingerprint instead of the passphrase. <strong>Honestly:</strong> a fingerprint is convenient, but it can be forced — at a border, or by someone holding your hand. Android binds the key to every strong biometric of the device: where a strong face unlock is enrolled (some stock Pixels; not on GrapheneOS), that opens the notes too, after a confirmation tap. The passphrase stays the real protection: it is required after every restart of the phone (as long as the box below is unticked), after a passphrase change and as soon as a new fingerprint is enrolled in the system. Technically a random key wrapped by the Android keystore unlocks the data key; nothing of it enters backups.",
  "set.bioPass":"Passphrase to confirm",
  "set.bioEnable":"Enable fingerprint",
  "set.bioKeep":"Also unlock with the fingerprint after a restart of the phone (off by default)",
  "set.bioKeepNote":"By default the app asks for the passphrase once after every restart. That protects in exactly one case: someone knows or forces your device PIN and can force your finger — a restart then helps, because the app asks for the passphrase afterwards. GrapheneOS reboots by default once the phone stays locked for 18 hours in a row (adjustable from 10 minutes to 72 hours); whoever sets that counter short or often leaves the phone lying around types the passphrase accordingly often. With this box ticked the fingerprint keeps working across a restart. Unchanged: passphrase after a passphrase change, a warning when a new fingerprint is enrolled in the system, “Lock now” as the bolt. Changeable only by disabling and enabling again.",
  "set.bioOnText":"Active. The fingerprint is enough to unlock — until the next restart, passphrase change or new fingerprint in the system. “Lock now” is the deliberate bolt: the next start then requires the passphrase, afterwards the fingerprint works again. Applies to this device only.",
  "set.bioOnTextKeep":"Active, across a restart of the phone as well — chosen that way when enabling. The fingerprint is enough to unlock until the passphrase is changed or a new fingerprint is enrolled in the system. “Lock now” is the deliberate bolt: the next start then requires the passphrase, afterwards the fingerprint works again. Changing this is only possible by disabling and enabling again. Applies to this device only.",
  "set.bioPendingText":"Pending. The renewed setup after the restart is still open: after the next passphrase the app asks for the fingerprint again.",
  "set.bioDisable":"Disable fingerprint",
  "set.secureTitle":"Screenshots and app switcher",
  "set.secure":"Block screenshots and hide the preview in the app switcher (on by default)",
  "set.secureNote":"On: Android refuses screenshots of the app; in screen recordings and when casting it stays black, and the app switcher shows an empty card without content. Off: you can take screenshots of your notes — the preview in the app switcher then shows their content; a preview captured when leaving stays until you return to the app, even if it has locked meanwhile. Locked and during setup the protection is always on. No protection against accessibility apps, root or a camera.",
  "help.hAegis":"Aegis hurdle on unlock",
  "help.pAegis":"Optionally the app asks for an Aegis code after the passphrase (Settings › Aegis hurdle). <strong>What it does:</strong> someone who peeked at your passphrase and holds your unlocked phone cannot get in without your Aegis app. <strong>What it does not do:</strong> the TOTP key lives inside the notes file itself. Whoever owns the file <em>and</em> the passphrase decrypts it outside the app — the format is openly documented. A real second factor needs a party that enforces it. For a local file the passphrase remains the only cryptographic protection; make it long.",
  "help.hBio":"Fingerprint unlock",
  "help.pBio":"Optionally the device fingerprint unlocks the notes (Settings › Fingerprint, Android app only). <strong>How it works:</strong> the data key is additionally wrapped under a random key; the Android keystore holds that key and releases it only after a strong fingerprint, freshly each time. The notes file itself stays unchanged and backups carry none of it. <strong>What it costs:</strong> a fingerprint is not a secret. It can be forced — by someone guiding your hand, or at a border; the passphrase in your head cannot. That is why the app demands the passphrase after every restart of the phone (unless you ticked “also after a restart” when enabling), after a passphrase change and as soon as a new fingerprint is enrolled in the system. If a fingerprint was newly enrolled, the app does not set access up again by itself but shows a warning until you read it or deliberately re-enable it. The same applies if the last fingerprint was deleted or the screen lock removed, even if you had disabled fingerprint unlock before. The restart rule is a rule in the code, not a cryptographic guarantee. <strong>The deliberate bolt:</strong> “Lock now” in Settings means the next start requires the passphrase — no fingerprint button, no prompt; afterwards the fingerprint works again without re-enabling. Use it before a border, before handing the phone over, whenever a finger could be forced.",
  "set.cpTitle":"Change passphrase","set.cpCur":"Current passphrase","set.cpNew":"New passphrase","set.cpRepeat":"Repeat","set.cpBtn":"Change",
  "set.cpNote":"Changing the passphrase also rotates the internal data key. Backups exported earlier keep their old passphrase.",
  "set.themeTitle":"Appearance","set.themeDark":"Black (Neon)","set.themeSoft":"Soft (Navy)","set.fontTitle":"Font size","set.fontM":"Normal","set.fontL":"Large","set.fontXL":"Extra large",
  "set.dangerTitle":"Danger zone","set.wipe":"Delete notes on this device",
  "set.wipeNote":"Removes the encrypted notes on <em>this</em> device only. Exported <code>.notes</code> files remain. No secure wiping of storage — the encryption takes care of that.",
  "foot.line1":"Alien Investor · Alien Notes · 100 % local · no cloud · no telemetry",
  "foot.line2":"Encryption: Argon2id · AES-256-GCM · WebCrypto",
  "foot.donate":"Recharge energy · Donate",
  "help.closeX":"Close",
  "help.title":"Manual",
  "help.h1":"What is Alien Notes?",
  "help.p1":"A <strong>local, encrypted notes app</strong> for notes, checklists and sketches. Runs fully <strong>offline</strong> — no cloud, no server, no telemetry, no account. The Android app does not even have an internet permission. The app itself never sends anything and only hands out plaintext when you trigger it — for example by copying, by selecting text (on the Linux desktop it lands in the middle-click selection) or with “As file”.",
  "help.warn":"There is no reset and no backdoor. Forget your passphrase and the notes are gone for good. Make regular backups and keep the passphrase safe.",
  "help.h2":"First steps",
  "help.l2":"<li><strong>Choose a passphrase</strong> — at least 12 characters, better six dice words (the suggest button builds them from the EFF list). Write it down and store it safely.</li><li><strong>+</strong> creates a note. The title may stay empty — the first line of the text serves as the title. There is no save button: the app saves while you type and when you leave the note.</li><li><strong>Checklists:</strong> switch a note to “Checklist” — every line becomes an entry with a box; “Done to the bottom” sorts ticked entries down. Switching back turns the entries into “- [ ] …” or “- [x] …” lines. Long entries wrap. Enter starts a new entry (in the middle of the text it splits it), pasted text with several lines becomes several entries.</li><li><strong>Sketches:</strong> Switch a note to “Sketch” and draw with your finger (with the mouse on the desktop) on the portrait canvas. Tools: freehand, line, arrow, rectangle, ellipse, triangle and hexagon (drag shapes from the start to the end point), three widths, solid or dashed, four colours. The eraser removes whole strokes. The grid shows guide lines, a second tap makes shapes and lines snap to it. A second finger cancels the current stroke; when you draw with a stylus, fingers and the palm do not count. “Clear all” (in the three-dot menu) asks first. Lines are stored, not images; a sketch holds up to 1000 strokes. Copy and “As file” are not available for sketches.</li><li><strong>Undo <span class='sym-undo' aria-hidden='true'></span> / Redo <span class='sym-redo' aria-hidden='true'></span>:</strong> The buttons at the top of the editor take back the latest changes to the open note and bring them back again. Typing counts as one step until a short pause, every other change on its own, including an entry removed with the cross <span class='sym-x' aria-hidden='true'></span>, a tick, sorting or switching between note, checklist and sketch; in a sketch every stroke, every eraser swipe and “Clear all”. Up to 50 steps (fewer for very long notes), only while the note is open: closing and locking clear the history. With a keyboard: Ctrl+Z and Ctrl+Shift+Z (or Ctrl+Y).</li><li><strong>Categories</strong> work like folders: type one freely (suggestions from existing ones). The list filters via the chips at the top; the “Favourites” chip shows favourites only, the “Open” chip only checklists with open items (both combine with a category). Pinned notes always sit at the top. <strong>No preview:</strong> the checkbox in the editor makes the list show only the title — against onlookers. <strong>Rename:</strong> tap the category chip, then the pencil <span class='sym-pen' aria-hidden='true'></span> next to it — every note of that category moves (including the trash); an empty name means “no category”.</li><li><strong>Several at once:</strong> the <span class='sym-sel' aria-hidden='true'></span> button next to the trash turns on checkboxes; tap rows to pick them (search and chips keep working, “All” picks every row shown; already picked notes stay picked even when a filter hides them). The bar at the bottom moves the picked notes to the trash (one “Undo” for all, at most 200 at once — that is what the trash holds), sets a category (existing ones are right there to pick, or just type a new one) or the favourite mark.</li><li><strong>Appearance:</strong> Settings › Appearance offers Black/Soft and three font sizes. Both are device settings — not in the file, not in the backup.</li><li>The search covers title, text, checklist entries and category (for sketches title and category).</li>",
  "help.h3":"Markdown preview",
  "help.p3":"Every text note (not checklists) has a “Markdown preview” switch. Editing always stays the plain text field; the preview renders a small subset: headings (<code>#</code> to <code>###</code>), <strong>bold</strong> (<code>**…**</code>), <em>italic</em> (<code>*…*</code>), lists (<code>-</code>, <code>1.</code> — numbered ones always start at 1), boxes (<code>- [ ]</code>, <code>- [x]</code>), code (<code>`…`</code>, ``` blocks or 4 spaces of indentation — so no indented sub-items), rules (<code>---</code>). Links are deliberately shown as text, never clickable — the app has no network anyway.",
  "help.h4":"Locking",
  "help.p4":"Unlike a password manager, the notes stay open by default: no lock after inactivity, and in the background only after 30 minutes. Both can be set under Settings, up to “never”. The background lock applies when you return after the chosen time; until then the key stays in memory. “Never” honestly means: no lock on return either — the key stays until the system ends the process or you quit the app. The file on the device is always encrypted, whatever you choose. “Lock now” clears the key and everything on screen immediately. <span class=\"no-desk\">With “immediately” the Android app also locks while the file picker is open. The chosen file (<code>.notes</code> or Standard Notes backup) is not lost: unlock within five minutes and the import continues with exactly this file (for a <code>.notes</code> backup with the file's passphrase prompt).</span> The Android app forbids screenshots by default and hides the preview in the app switcher (can be switched off in Settings).",
  "help.hTrash":"Trash",
  "help.pTrash":"Deleted notes go to the trash for <strong>30 days</strong> — the icon right of the <strong>+</strong> in the search row; the number next to it says how much is in there. It shows only <strong>title, type and date of deletion</strong>. <strong>The trash holds 200 notes</strong>; once it is full the next deletion destroys the oldest one immediately and for good, and the confirmation tells you which one. <strong>Honestly:</strong> while a note sits in the trash it is also part of every backup of this device. To get rid of something right away use “Delete permanently” or “Empty trash”. <strong>The trash is device-local:</strong> a deletion travels to your other devices when merging, the <em>content</em> does not. So you can only restore on the device where you deleted.",
  "help.h7":"Backup & sync",
  "help.l7":"<li><strong>Create backup</strong> writes a <code>.notes</code> file (encrypted with your passphrase). It can safely go into Syncthing, onto a stick or into a backup.</li><li><strong>Import</strong> merges: per note the newer change wins, deletions are carried over (for one year). The file may use a different passphrase — your local one stays.</li><li>With two devices: export on both regularly and import the other's backup. Both sides end up at the same state.</li><li>Alien Pass and Alien Notes use the same file format family but separate files: a <code>.vault</code> file is refused here, a <code>.notes</code> file there — they never share keys.</li><li class=\"no-desk\"><strong>If “Lock in background” is set to “immediately”</strong>, the Android app locks when the file picker opens. The chosen file is not lost: unlock within five minutes and the import continues with exactly this file (backup as well as Standard Notes; for a <code>.notes</code> backup the file's passphrase prompt follows).</li>",
  "help.h8":"Clipboard and file",
  "help.l8":"<li>“Copy” puts the whole note into the clipboard (title, text or checklist as “- [x] …” lines).</li><li>The app clears the clipboard after the chosen time (default 30 s) and when it locks. With “Lock in background: immediately” the app locks as soon as you switch away, but the copied note stays until the chosen time runs out, so you can still paste it into another app. Notes are not always secret, so this can be switched off in Settings.</li><li class=\"no-desk\">The Android app always empties the whole clipboard when it clears: anything you copy in another app before then is gone as well. If you want to copy and paste something else right away, wait until the chosen time has run out or set it shorter.</li><li>The Android app flags copied content as <strong>sensitive</strong>: the system preview shown when copying hides the content (Android 13+).</li><li class=\"no-desk\">In the Android app, both also apply to text you select and copy or cut via Android's selection bar. Entries such as “Share”, “Web search” or “Translate” in that bar hand the text straight to another app, without the clipboard, also from the Markdown view. The app can neither flag it as sensitive nor take it back.</li><li>“As file” saves the open note as a Markdown file (<code>.md</code>, the same text as “Copy”). The file is <strong>not encrypted</strong> — after a confirmation it lives outside Alien Notes, wherever you put it. The file name only carries the date and time, never the title.</li><li class=\"no-desk\">In the Android app the file goes through the share sheet. The app hands over a copy from its private cache and deletes it on the next unlock and on the next start. The share sheet belongs to the system: it stays open even if the app locks behind it.</li><li class=\"no-desk\"><strong>Printing on the phone:</strong> open the <code>.md</code> file in a Markdown or text app that can export a PDF, and print the PDF, ideally with an app without network permission. The PDF is not encrypted either; delete it after printing.</li>",
  "help.h9":"Security in detail",
  "help.l9":"<li><strong>Key derivation:</strong> Argon2id (default 64 MiB, 3 passes) from your passphrase — memory-hard, so expensive for GPU attacks on a stolen file.</li><li><strong>Encryption:</strong> AES-256-GCM (WebCrypto). A random data key encrypts the notes; the passphrase only wraps that key. The file header is authenticated too — tampering is detected.</li><li><strong>Device:</strong> the Android app requests exactly two normal permissions, both for the fingerprint sensor: USE_BIOMETRIC and USE_FINGERPRINT (the latter only up to Android 8.1, brought in by the AndroidX biometric library). No internet, no storage, no contacts. Besides these the APK only carries the AndroidX-generated signature permission DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION, which grants nothing. It forbids screenshots and app-switcher preview (FLAG_SECURE, can be switched off), excludes itself from cloud, adb and device-to-device backups and keeps its fields out of the Android autofill framework (since 1.4): a password manager set up as the autofill service no longer sees the passphrase fields and cannot offer to save them.</li><li><strong>Third-party code:</strong> only the Argon2 library hash-wasm (MIT) and the EFF word list, both bundled and hash-checked in the build. No CDN, no tracker.</li><li><strong>File version:</strong> since 1.14 the notes file carries version 2. Older app versions no longer open it and report “newer app version” instead of silently losing sketches when syncing — so update phone and desktop together. Older backups can still be imported.</li><li><strong>Limits:</strong> no photos, image files or attachments (the app stores sketches as lines, i.e. vector data, in the encrypted file), no per-note passwords. A passphrase cannot be recovered. The keyboard app on your phone sees everything you type. The Android app asks it not to learn from what you type (Gboard then shows its incognito icon). This is only a request: not every keyboard honours it, and the keyboard still sees what you type. To be sure, use a keyboard without personalised learning or turn it off there.</li>"
};
const T = {
  "err.setupShort":{de:"Mindestens 12 Zeichen.",en:"At least 12 characters."},
  "err.setupMismatch":{de:"Die Passphrasen stimmen nicht überein.",en:"Passphrases do not match."},
  "err.setupFailed":{de:"Einrichten fehlgeschlagen (WebCrypto/WASM nicht verfügbar?).",en:"Setup failed (WebCrypto/WASM unavailable?)."},
  "err.wrongPass":{de:"Falsche Passphrase oder beschädigte Datei.",en:"Wrong passphrase or damaged file."},
  "err.wait":{de:"Zu viele Fehlversuche — bitte {s} s warten.",en:"Too many failed attempts — wait {s} s."},
  "err.fileFormat":{de:"Keine gültige Alien-Notes-.notes-Datei (eine .vault-Datei von Alien Pass wird hier nicht angenommen).",en:"Not a valid Alien Notes .notes file (an Alien Pass .vault file is not accepted here)."},
  "err.fileNewer":{de:"Die Datei stammt aus einer neueren App-Version. Bitte App aktualisieren.",en:"The file comes from a newer app version. Please update the app."},
  "err.fileBounds":{de:"Die Datei verlangt unzulässige Argon2-Parameter — sie wird nicht geöffnet.",en:"The file demands out-of-bounds Argon2 parameters — it is not opened."},
  "err.fileLarge":{de:"Datei zu groß.",en:"File too large."},
  "err.fileFull":{de:"Notizen-Datei würde über {m} MB wachsen — Änderung verworfen. Notizen kürzen oder Papierkorb leeren.",en:"Notes file would grow beyond {m} MB — change discarded. Shorten notes or empty the trash."},
  "toast.fileOver":{de:"Notizen-Datei über {m} MB: bis zum Aufräumen werden nur noch Änderungen gespeichert, die sie nicht weiter vergrößern (Löschen, Haken, kleine Korrekturen).",en:"Notes file over {m} MB: until you tidy up, only changes that do not grow it further are saved (deleting, ticks, small edits)."},
  "bk.tooBig":{de:"Über {m} MB — lässt sich erst wieder einspielen, wenn die Notizen-Datei kleiner ist (Notizen löschen, Papierkorb leeren).",en:"Over {m} MB — can only be imported again once the notes file is smaller (delete notes, empty the trash)."},
  "err.tooMany":{de:"Zu viele Notizen (max. 5.000).",en:"Too many notes (max. 5,000)."},
  "err.fileContent":{de:"Die Datei ließ sich öffnen, ihr Inhalt ist aber beschädigt oder ungültig. Nichts wurde geändert.",en:"The file opened, but its content is damaged or invalid. Nothing was changed."},
  "err.fileSketch":{de:"Die Datei enthält eine ungültige Skizze (beschädigt oder aus einer neueren App-Version). Nichts wurde geändert.",en:"The file contains an invalid sketch (damaged or from a newer app version). Nothing was changed."},
  "err.fileBody":{de:"Der Schlüssel stimmt, aber die Datei wurde verändert oder ist beschädigt. Nichts wurde geändert.",en:"The key is correct, but the file was changed or is damaged. Nothing was changed."},
  "err.saveFailed":{de:"Speichern fehlgeschlagen — Änderung verworfen (Speicher voll?).",en:"Save failed — change discarded (storage full?)."},
  "err.storeRead":{de:"Notizen-Datei nicht lesbar — es wurde nichts überschrieben. Rechte und Datenträger prüfen, dann neu starten.",en:"Notes file not readable — nothing was overwritten. Check permissions and disk, then restart."},
  "err.cpShort":{de:"Neue Passphrase: mindestens 12 Zeichen.",en:"New passphrase: at least 12 characters."},
  "err.cpMismatch":{de:"Die neuen Passphrasen stimmen nicht überein.",en:"New passphrases do not match."},
  "err.cpWrong":{de:"Aktuelle Passphrase falsch.",en:"Current passphrase is wrong."},
  "err.passEmpty":{de:"Bitte die Passphrase eingeben.",en:"Please enter the passphrase."},
  "err.totp6":{de:"Bitte den 6-stelligen Code eingeben.",en:"Please enter the 6-digit code."},
  "err.totpSetupBad":{de:"Code stimmt nicht. In Aegis prüfen.",en:"Code doesn't match. Check in Aegis."},
  "err.itemsMax":{de:"Höchstens {n} Einträge je Checkliste.",en:"At most {n} entries per checklist."},
  "busy.checking":{de:"Prüfe…",en:"Checking…"},
  "what.secret":{de:"Schlüssel",en:"Key"},"what.otpauth":{de:"otpauth-Link",en:"otpauth link"},
  "confirm.totpDisable":{de:"Aegis-Hürde wirklich deaktivieren?",en:"Really disable the Aegis hurdle?"},
  "toast.totpOn":{de:"Aegis-Hürde aktiv",en:"Aegis hurdle active"},"toast.totpOff":{de:"Aegis-Hürde deaktiviert",en:"Aegis hurdle disabled"},
  "toast.passChangedBio":{de:"Passphrase geändert, Datenschlüssel erneuert — Fingerabdruck deaktiviert, in den Einstellungen neu aktivieren",en:"Passphrase changed, data key rotated — fingerprint disabled, re-enable it in Settings"},
  "bio.promptTitle":{de:"Alien Notes",en:"Alien Notes"},
  "bio.promptUnlock":{de:"Notizen entsperren",en:"Unlock notes"},
  "bio.promptEnroll":{de:"Fingerabdruck-Entsperren aktivieren",en:"Enable fingerprint unlock"},
  "bio.promptRearm":{de:"Nach dem Neustart: Fingerabdruck neu bestätigen",en:"After restart: confirm fingerprint again"},
  "bio.usePass":{de:"Passphrase",en:"Passphrase"},
  "bio.afterReboot":{de:"Nach dem Neustart einmal die Passphrase eingeben — danach gilt der Fingerabdruck wieder.",en:"After the restart, enter the passphrase once — the fingerprint works again afterwards."},
  "bio.reset":{de:"Fingerabdruck-Entsperren ist aus: Seit dem letzten Aktivieren wurde in Android ein Fingerabdruck neu registriert, der letzte gelöscht oder die Bildschirmsperre entfernt. Bitte die Passphrase eingeben.",en:"Fingerprint unlock is off: since it was last enabled, a fingerprint was newly enrolled in Android, the last one was deleted or the screen lock was removed. Please enter the passphrase."},
  "bio.lockout":{de:"Zu viele Fehlversuche — der Sensor ist vorübergehend gesperrt. Bitte Passphrase.",en:"Too many attempts — the sensor is temporarily locked. Use the passphrase."},
  "bio.gone":{de:"Das Fingerabdruck-Entsperren ist nicht mehr eingerichtet. Bitte die Passphrase eingeben und es in den Einstellungen neu aktivieren.",en:"Fingerprint unlock is no longer set up. Please enter the passphrase and re-enable it in Settings."},
  "bio.pending":{de:"Fingerabdruck noch nicht wieder eingerichtet. Die App fragt nach der nächsten Passphrase erneut.",en:"Fingerprint not set up again yet. The app will ask again after the next passphrase."},
  "bio.cancelled":{de:"Fingerabdruck abgebrochen — Entsperren bleibt bei der Passphrase",en:"Fingerprint cancelled — unlocking stays with the passphrase"},
  "bio.failed":{de:"Fingerabdruck nicht eingerichtet (Fehler im Keystore)",en:"Fingerprint not set up (keystore error)"},
  "bio.rearmRefused":{de:"Fingerabdruck NICHT wieder aktiviert: Seit dem letzten Aktivieren wurde in Android ein Fingerabdruck neu registriert, der letzte gelöscht oder die Bildschirmsperre entfernt. Warst du das nicht selbst, prüfe die Fingerabdrücke in den Android-Einstellungen. Neu aktivieren geht in den Einstellungen.",en:"Fingerprint NOT re-enabled: since it was last enabled, a fingerprint was newly enrolled in Android, the last one was deleted or the screen lock was removed. If that was not you, check the fingerprints in Android settings. You can re-enable it in Settings."},
  "bio.enableRefused":{de:"Fingerabdruck NICHT aktiviert: Seit dem letzten Aktivieren wurde in Android ein Fingerabdruck neu registriert, der letzte gelöscht oder die Bildschirmsperre entfernt. Warst du das nicht selbst, prüfe die Fingerabdrücke in den Android-Einstellungen. Danach erneut aktivieren.",en:"Fingerprint NOT enabled: since it was last enabled, a fingerprint was newly enrolled in Android, the last one was deleted or the screen lock was removed. If that was not you, check the fingerprints in Android settings. Then enable it again."},
  "bio.alert":{de:"Fingerabdruck-Entsperren ist aus: Seit dem letzten Aktivieren wurde in Android ein Fingerabdruck neu registriert, der letzte gelöscht oder die Bildschirmsperre entfernt. Warst du das nicht selbst, prüfe sofort die Fingerabdrücke in den Android-Einstellungen (Sicherheit) und entferne fremde. Danach kannst du den Fingerabdruck in den Einstellungen bewusst neu aktivieren.",en:"Fingerprint unlock is off: since it was last enabled, a fingerprint was newly enrolled in Android, the last one was deleted or the screen lock was removed. If that was not you, check the fingerprints in Android settings (Security) right away and remove unknown ones. Afterwards you can deliberately re-enable fingerprint unlock in Settings."},
  "bio.alertOk":{de:"Gelesen",en:"Got it"},
  "bio.on":{de:"Fingerabdruck-Entsperren aktiv",en:"Fingerprint unlock active"},"bio.off":{de:"Fingerabdruck-Entsperren deaktiviert",en:"Fingerprint unlock disabled"},
  "bio.rearmed":{de:"Fingerabdruck wieder aktiv",en:"Fingerprint active again"},
  "bio.naEnrolled":{de:"Im System ist kein Fingerabdruck eingerichtet (Android-Einstellungen › Sicherheit).",en:"No fingerprint enrolled in the system (Android settings › Security)."},
  "bio.naHardware":{de:"Dieses Gerät hat keinen Fingerabdrucksensor der Klasse „stark“ (Android-Einstufung).",en:"This device has no fingerprint sensor of Android's 'strong' class."},
  "bio.naNow":{de:"Fingerabdrucksensor derzeit nicht verfügbar.",en:"Fingerprint sensor currently unavailable."},
  "bio.wrapMismatch":{de:"Die Notizen-Datei passt nicht mehr zum Fingerabdruck (Schlüsselbereich verändert) — Fingerabdruck verweigert, er bleibt aber eingerichtet. Mit der Passphrase entsperren; öffnet auch sie nicht, ist die Datei beschädigt oder ersetzt.",en:"The notes file no longer matches the fingerprint (key section altered) — fingerprint refused, but it stays set up. Unlock with the passphrase; if that fails too, the file is damaged or was replaced."},
  "bio.aborted":{de:"Fingerabdruck nicht aktiviert — Vorgang durch Sperre oder Passphrase-Wechsel abgebrochen",en:"Fingerprint not enabled — interrupted by lock or passphrase change"},
  "bio.busy":{de:"Bitte erst den laufenden Fingerabdruck-Vorgang abschließen.",en:"Finish the pending fingerprint step first."},
  "bio.held":{de:"Bewusst gesperrt: Diesmal ist die Passphrase nötig — danach gilt der Fingerabdruck wieder.",en:"Locked deliberately: the passphrase is required this time — the fingerprint works again afterwards."},
  "bio.tampered":{de:"Der Fingerabdruck-Slot wurde verändert — Fingerabdruck verworfen. Bitte die Passphrase eingeben und den Fingerabdruck in den Einstellungen bewusst neu aktivieren.",en:"The fingerprint slot was altered — fingerprint discarded. Enter the passphrase and deliberately re-enable the fingerprint in Settings."},
  "confirm.bioDisable":{de:"Fingerabdruck-Entsperren wirklich deaktivieren?",en:"Really disable fingerprint unlock?"},
  "pin.format":{de:"Die PIN muss aus {a} bis {b} Ziffern bestehen.",en:"The PIN must be {a} to {b} digits."},
  "pin.mismatch":{de:"Die beiden PINs stimmen nicht überein.",en:"The two PINs do not match."},
  "pin.wrong":{de:"Falsche PIN — noch {n} Versuch(e), danach ist die PIN verworfen.",en:"Wrong PIN — {n} attempt(s) left, then the PIN is discarded."},
  "pin.dropped":{de:"Drei Fehlversuche: Das Schnell-Entsperren per PIN wurde verworfen. Bitte die Passphrase eingeben; danach lässt sich in den Einstellungen eine neue PIN einrichten.",en:"Three wrong attempts: quick unlock with a PIN was discarded. Enter the passphrase; afterwards you can set up a new PIN in Settings."},
  "pin.fileChanged":{de:"Die Notizen-Datei hat sich geändert — die PIN gilt nicht mehr. Bitte die Passphrase eingeben.",en:"The notes file has changed — the PIN no longer applies. Please enter the passphrase."},
  "pin.on":{de:"Schnell-Entsperren per PIN aktiv — bis die App beendet wird, höchstens 24 Stunden",en:"Quick unlock with a PIN active — until the app is quit, at most 24 hours"},
  "pin.off":{de:"PIN verworfen — beim nächsten Entsperren gilt die Passphrase",en:"PIN discarded — the next unlock needs the passphrase"},
  "pin.busy":{de:"Bitte erst den laufenden PIN-Vorgang abschließen.",en:"Finish the pending PIN step first."},
  "pin.expired":{de:"Die PIN ist abgelaufen (24 Stunden) — bitte die Passphrase eingeben; danach lässt sich eine neue PIN einrichten.",en:"The PIN has expired (24 hours) — please enter the passphrase; afterwards you can set up a new PIN."},
  "pin.failed":{de:"PIN konnte nicht eingerichtet werden.",en:"The PIN could not be set up."},
  "pin.aborted":{de:"PIN nicht eingerichtet — Vorgang durch Sperre oder Passphrase-Wechsel abgebrochen",en:"PIN not set up — interrupted by lock or passphrase change"},
  "confirm.pinDisable":{de:"Schnell-Entsperren per PIN wirklich verwerfen? Beim nächsten Entsperren wird die Passphrase verlangt.",en:"Really discard quick unlock with a PIN? The next unlock will require the passphrase."},
  "pw.toggle":{de:"Anzeigen / verbergen",en:"Show / hide"},
  "busy.decrypting":{de:"Entschlüssele…",en:"Decrypting…"},
  "busy.creating":{de:"Erzeuge Schlüssel…",en:"Deriving key…"},
  "busy.changing":{de:"Ändere…",en:"Changing…"},
  "bench.run":{de:"Messe Argon2-Dauer auf diesem Gerät…",en:"Benchmarking Argon2 on this device…"},
  "bench.done":{de:"Standard (64 MiB) braucht hier ~{ms} ms je Entsperren.",en:"Standard (64 MiB) takes ~{ms} ms per unlock here."},
  "bench.light":{de:"Standard (64 MiB) braucht hier ~{ms} ms — „Leicht“ vorgewählt.",en:"Standard (64 MiB) takes ~{ms} ms here — “Light” preselected."},
  "bench.strong":{de:"Standard (64 MiB) braucht hier nur ~{ms} ms — „Stark“ vorgewählt.",en:"Standard (64 MiB) takes only ~{ms} ms here — “Strong” preselected."},
  "toast.vaultCreated":{de:"Notizen eingerichtet — Passphrase sicher aufbewahren!",en:"Notes set up — keep the passphrase safe!"},
  "toast.autolocked":{de:"Automatisch gesperrt",en:"Locked automatically"},
  "toast.saved":{de:"Gespeichert",en:"Saved"},
  "toast.trashed":{de:"In den Papierkorb gelegt — {d} Tage wiederherstellbar",en:"Moved to the trash — restorable for {d} days"},
  "toast.restored":{de:"Notiz wiederhergestellt",en:"Note restored"},
  "toast.undo":{de:"Rückgängig",en:"Undo"},
  "toast.undoGone":{de:"Die Notiz ist nicht mehr im Papierkorb.",en:"The note is no longer in the trash."},
  "toast.purged":{de:"Notiz endgültig gelöscht",en:"Note permanently deleted"},
  "toast.trashEmptied":{de:"Papierkorb geleert",en:"Trash emptied"},
  "toast.discarded":{de:"Leere Notiz verworfen",en:"Empty note discarded"},
  "toast.exampleBusy":{de:"Das Beispiel passt nur in eine leere Notiz",en:"The example only fits into an empty note"},
  "toast.bodyFull":{de:"Die Notiz ist voll ({n} Zeichen)",en:"The note is full ({n} characters)"},
  "confirm.resetDone":{de:"Alle {n} Haken entfernen?",en:"Remove all {n} ticks?"},
  "cheat.exampleTitle":{de:"Markdown-Beispiel",en:"Markdown example"},
  "cheat.exampleText":{de:"# Markdown-Beispiel\n\nDas ist **fett**, das *kursiv* und das `Code`.\n\n## Liste\n\n- ein Punkt\n- noch ein Punkt\n\n1. erster\n2. zweiter\n\n## Kästchen\n\n- [ ] offen\n- [x] erledigt\n\n---\n\n```\nCode-Block\nzweite Zeile\n```\n\nLinks bleiben Text: https://alien-investor.org\nÜber „Text“ siehst du die Quelle dieser Notiz.",en:"# Markdown example\n\nThis is **bold**, this *italic* and this `code`.\n\n## List\n\n- one item\n- another item\n\n1. first\n2. second\n\n## Boxes\n\n- [ ] open\n- [x] done\n\n---\n\n```\ncode block\nsecond line\n```\n\nLinks stay text: https://alien-investor.org\nUse “Text” to see the source of this note."},
  "toast.suggest":{de:"Vorschlag eingetragen — jetzt aufschreiben!",en:"Suggestion filled in — write it down now!"},
  "toast.wordsMissing":{de:"Wortliste fehlt — Würfelwörter nicht verfügbar",en:"Word list missing — dice words unavailable"},
  "toast.noEntry":{de:"Keine Notiz gewählt",en:"No note selected"},
  "toast.passChanged":{de:"Passphrase geändert, Datenschlüssel erneuert",en:"Passphrase changed, data key rotated"},
  "trash.btn":{de:"Papierkorb",en:"Trash"},
  "trash.count":{de:"{n} im Papierkorb — jeweils {d} Tage ab dem Löschen wiederherstellbar (höchstens {m}).",en:"{n} in the trash — each restorable for {d} days after deletion (at most {m})."},
  "trash.countFull":{de:"{n} im Papierkorb — das ist die Höchstzahl. Jede weitere Löschung vernichtet die älteste sofort und endgültig.",en:"{n} in the trash — that is the maximum. Every further deletion destroys the oldest one immediately and for good."},
  "trash.empty":{de:"Der Papierkorb ist leer.",en:"The trash is empty."},
  "trash.untitled":{de:"(ohne Titel)",en:"(untitled)"},
  "trash.deletedOn":{de:"gelöscht am {d}",en:"deleted on {d}"},
  "trash.restore":{de:"Wiederherstellen",en:"Restore"},
  "trash.purge":{de:"Endgültig löschen",en:"Delete permanently"},
  "copy.done":{de:"{what} kopiert · wird in {s} s geleert",en:"{what} copied · cleared in {s} s"},
  "copy.doneNoClear":{de:"{what} kopiert",en:"{what} copied"},
  "copy.manual":{de:"Kopieren nicht möglich — bitte manuell markieren",en:"Copy not possible — please select manually"},
  "copy.empty":{de:"Nichts zu kopieren",en:"Nothing to copy"},
  "exp.empty":{de:"Leere Notiz — nichts zu speichern",en:"Empty note — nothing to save"},
  "exp.ask":{de:"Diese Notiz als Markdown-Datei speichern? Die Datei ist unverschlüsselt: Wer sie findet, kann sie lesen.",en:"Save this note as a Markdown file? The file is not encrypted: anyone who finds it can read it."},
  "exp.askNative":{de:"Diese Notiz als Markdown-Datei teilen? Die Datei ist unverschlüsselt: Wer sie findet, kann sie lesen. Danach öffnet sich der Teilen-Dialog — dort ein Ziel wählen.",en:"Share this note as a Markdown file? The file is not encrypted: anyone who finds it can read it. The share sheet opens next — pick a destination there."},
  "exp.ok":{de:"Speichern",en:"Save"},"exp.okNative":{de:"Teilen",en:"Share"},
  "exp.done":{de:"Gespeichert: {n} — unverschlüsselt, liegt jetzt außerhalb von Alien Notes.",en:"Saved: {n} — not encrypted, it now lives outside Alien Notes."},
  "exp.doneShare":{de:"Über den Teilen-Dialog bereitgestellt: {n} — unverschlüsselt.",en:"Offered via the share sheet: {n} — not encrypted."},
  "exp.failed":{de:"Speichern fehlgeschlagen: {e}",en:"Saving failed: {e}"},
  "exp.dropped":{de:"„Als Datei“ wurde nicht gespeichert: Die App hat gesperrt, während der Speichern-Dialog offen war.",en:"“As file” was not saved: the app locked while the save dialog was open."},
  "what.note":{de:"Notiz",en:"Note"},"what.sel":{de:"Markierung",en:"Selection"},
  "list.hidden":{de:"Vorschau aus",en:"Preview off"},
  "sel.count":{de:"{n} ausgewählt",en:"{n} selected"},"sel.count1":{de:"1 ausgewählt",en:"1 selected"},"sel.fav":{de:"Favorit",en:"Favourite"},"sel.unfav":{de:"Favorit weg",en:"Unfavourite"},
  "confirm.selDelete":{de:"{n} Notizen in den Papierkorb legen? {d} Tage wiederherstellbar, danach endgültig.",en:"Move {n} notes to the trash? Restorable for {d} days, then gone for good."},
  "confirm.selDeleteFull":{de:"{n} Notizen in den Papierkorb legen? Der Papierkorb fasst {m} — dabei werden die {o} ältesten darin sofort und endgültig vernichtet.",en:"Move {n} notes to the trash? The trash holds {m} — the {o} oldest in it will be destroyed immediately and for good."},
  "confirm.selCat":{de:"Kategorie für {n} Notizen setzen (leer = ohne Kategorie):",en:"Set the category for {n} notes (empty = no category):"},
  "toast.selTrashed":{de:"{n} Notizen im Papierkorb",en:"{n} notes in the trash"},"toast.selRestored":{de:"{n} Notizen wiederhergestellt",en:"{n} notes restored"},
  "toast.selTooMany":{de:"Höchstens {m} Notizen auf einmal in den Papierkorb — bitte die Auswahl verkleinern.",en:"At most {m} notes to the trash at once — please reduce the selection."},
  "toast.selRestoredPart":{de:"{n} von {t} Notizen wiederhergestellt — mehr passen nicht (max. 5.000), der Rest bleibt im Papierkorb.",en:"{n} of {t} notes restored — no room for more (max. 5,000), the rest stays in the trash."},
  "toast.selFav":{de:"{n} Notizen als Favorit",en:"{n} notes marked favourite"},"toast.selUnfav":{de:"Favorit entfernt bei {n} Notizen",en:"Favourite removed from {n} notes"},
  "chip.open":{de:"Offen",en:"Open"},"chip.openTitle":{de:"Nur Checklisten mit offenen Einträgen",en:"Only checklists with open items"},
  "chip.all":{de:"Alle",en:"All"},"chip.none":{de:"Ohne Kategorie",en:"No category"},"chip.fav":{de:"Favoriten",en:"Favourites"},
  "pill.list":{de:"Liste",en:"List"},"pill.sketch":{de:"Skizze",en:"Sketch"},"pill.pin":{de:"Oben",en:"Pinned"},"pill.fav":{de:"Favorit",en:"Favourite"},"md.boxOpen":{de:"offen",en:"open"},"md.boxDone":{de:"erledigt",en:"done"},
  "list.empty":{de:"Noch keine Notizen.\nTippe auf + für die erste Notiz.",en:"No notes yet.\nTap + for the first note."},
  "list.noMatch":{de:"Keine Treffer.",en:"No matches."},
  "list.count1":{de:"1 Notiz",en:"1 note"},
  "list.count":{de:"{n} Notizen",en:"{n} notes"},
  "list.countOf":{de:"{n} von {t} Notizen",en:"{n} of {t} notes"},
  "list.progress":{de:"{d} von {n} erledigt",en:"{d} of {n} done"},
  "list.itemsEmpty":{de:"Leere Checkliste",en:"Empty checklist"},
  "add.titleNew":{de:"Neue Notiz",en:"New note"},
  "add.titleEdit":{de:"Notiz bearbeiten",en:"Edit note"},
  "add.titleNewList":{de:"Neue Checkliste",en:"New checklist"},
  "add.titleEditList":{de:"Checkliste bearbeiten",en:"Edit checklist"},
  "add.titleNewSketch":{de:"Neue Skizze",en:"New sketch"},
  "add.titleEditSketch":{de:"Skizze bearbeiten",en:"Edit sketch"},
  "ed.strokes":{de:"{n} Striche",en:"{n} strokes"},
  "ed.strokes1":{de:"1 Strich",en:"1 stroke"},
  "list.sketch":{de:"Skizze · {n} Striche",en:"Sketch · {n} strokes"},
  "list.sketch1":{de:"Skizze · 1 Strich",en:"Sketch · 1 stroke"},
  "list.sketchEmpty":{de:"Leere Skizze",en:"Empty sketch"},
  "sk.grid0":{de:"Gitter aus (tippen: Gitter an)",en:"Grid off (tap: grid on)"},
  "sk.grid1":{de:"Gitter an (tippen: Formen rasten ein)",en:"Grid on (tap: shapes snap)"},
  "sk.grid2":{de:"Gitter an, Formen rasten ein (tippen: aus)",en:"Grid on, shapes snap (tap: off)"},
  "sk.full":{de:"Skizze ist voll — für weitere Striche eine neue Skizze anlegen",en:"Sketch is full — start a new sketch for more strokes"},
  "sk.invalid":{de:"Skizze lässt sich so nicht speichern — nichts geschrieben",en:"This sketch cannot be saved — nothing written"},
  "sk.clearAsk":{de:"Alle {n} Striche löschen? Mit „Rückgängig“ holst du sie zurück.",en:"Delete all {n} strokes? “Undo” brings them back."},
  "sk.clearAsk1":{de:"Den Strich löschen? Mit „Rückgängig“ holst du ihn zurück.",en:"Delete the stroke? “Undo” brings it back."},
  "sk.clearOk":{de:"Alles löschen",en:"Clear all"},
  "confirm.toSketch":{de:"In eine Skizze umwandeln? Text bzw. Einträge werden nicht übernommen, ein eingetragener Titel bleibt. Mit „Rückgängig“ holst du sie zurück.",en:"Convert to a sketch? Text or entries are not carried over, an entered title stays. “Undo” brings them back."},
  "confirm.fromSketch":{de:"Skizze umwandeln? Die Zeichnung wird nicht übernommen, der Titel bleibt. Mit „Rückgängig“ holst du sie zurück.",en:"Convert the sketch? The drawing is not carried over, the title stays. “Undo” brings it back."},
  "ed.count":{de:"{c} Zeichen · {w} Wörter",en:"{c} characters · {w} words"},
  "ed.items":{de:"{d} von {n} erledigt",en:"{d} of {n} done"},
  "ed.meta":{de:"Angelegt {c} · Geändert {u}",en:"Created {c} · Updated {u}"},
  "ed.itemPh":{de:"Eintrag",en:"Entry"},"ed.itemDel":{de:"Eintrag entfernen",en:"Remove entry"},
  "ed.undo":{de:"Rückgängig",en:"Undo"},"ed.redo":{de:"Wiederholen",en:"Redo"},
  "confirm.toList":{de:"In eine Checkliste umwandeln? Jede Zeile des Textes wird ein Eintrag (leere Zeilen fallen weg, Zeilen über {c} Zeichen werden gekürzt, mehr als {n} Zeilen werden abgeschnitten). Einrückung und mehrfache Leerzeichen fallen weg; Überschriften, Fett und andere Auszeichnung bleiben nur als Zeichen stehen.",en:"Convert to a checklist? Every line of the text becomes an entry (empty lines are dropped, lines over {c} characters are shortened, more than {n} lines are cut). Indentation and repeated spaces are lost; headings, bold and other markup remain only as plain characters."},
  "confirm.toText":{de:"In eine Textnotiz umwandeln? Die Einträge werden Zeilen mit „- [ ]“- bzw. „- [x]“-Kästchen; erledigte Haken bleiben nur als Text.",en:"Convert to a text note? The entries become lines with “- [ ]” or “- [x]” boxes; ticks survive only as text."},
  "confirm.delete":{de:"„{t}“ in den Papierkorb legen? {d} Tage wiederherstellbar, danach endgültig. (Wird beim Sync auf andere Geräte übernommen.)",en:"Move “{t}” to the trash? Restorable for {d} days, then gone for good. (Deletion syncs to other devices.)"},
  "confirm.deleteFull":{de:"„{t}“ in den Papierkorb legen? Der Papierkorb ist voll ({m}) — dabei wird „{o}“ (gelöscht am {od}) sofort und endgültig vernichtet. (Die Löschung wird beim Sync übernommen, der Papierkorb-Inhalt bleibt auf diesem Gerät.)",en:"Move “{t}” to the trash? The trash is full ({m}) — doing so destroys “{o}” (deleted on {od}) immediately and for good. (The deletion syncs to other devices, the trash content stays on this one.)"},
  "confirm.purge":{de:"„{t}“ endgültig löschen? Das lässt sich nicht rückgängig machen.",en:"Delete “{t}” permanently? This cannot be undone."},
  "confirm.emptyTrash":{de:"Alle {n} Notizen im Papierkorb endgültig löschen? Das lässt sich nicht rückgängig machen.",en:"Permanently delete all {n} notes in the trash? This cannot be undone."},
  "confirm.wipe":{de:"Die Notizen auf diesem Gerät wirklich löschen? Ohne Backup ist alles weg.",en:"Really delete the notes on this device? Without a backup everything is gone."},"err.wipeFailed":{de:"Nicht gelöscht: Die Notizen-Datei ließ sich nicht entfernen. Es bleibt alles wie vorher.",en:"Not deleted: the notes file could not be removed. Everything stays as it was."},
  "dlg.import":{de:"Übernehmen",en:"Import"},
  "sn.errJson":{de:"Das ist keine lesbare Backup-Datei (kein JSON).",en:"This is not a readable backup file (not JSON)."},
  "sn.errFormat":{de:"Das ist kein Standard-Notes-Backup (keine Liste „items“).",en:"This is not a Standard Notes backup (no “items” list)."},
  "sn.errZipNoSn":{de:"Im ZIP fehlt die Datei „Standard Notes Backup and Import File.txt“ — ist das ein entschlüsseltes Standard-Notes-Backup?",en:"The ZIP does not contain “Standard Notes Backup and Import File.txt” — is this a decrypted Standard Notes backup?"},
  "sn.errZipUnsupported":{de:"Dieses System kann das ZIP nicht entpacken. Bitte entpacken und die Datei „Standard Notes Backup and Import File.txt“ wählen.",en:"This system cannot unpack the ZIP. Please unpack it and choose “Standard Notes Backup and Import File.txt”."},
  "sn.errZipBad":{de:"Das ZIP lässt sich nicht lesen (beschädigt, verschlüsselt, mehrteilig oder ZIP64).",en:"The ZIP cannot be read (damaged, encrypted, multi-part or ZIP64)."},
  "sn.errEncrypted":{de:"Das Backup ist verschlüsselt. In Standard Notes ein entschlüsseltes Backup herunterladen (Einstellungen › Backups › „Data backups“: Decrypted, dann „Download backup“).",en:"This backup is encrypted. Download a decrypted backup in Standard Notes (Preferences › Backups › “Data backups”: Decrypted, then “Download backup”)."},
  "sn.take":{de:"{n} Notizen werden übernommen, {t} davon in den Papierkorb.",en:"{n} notes will be imported, {t} of them into the trash."},
  "sn.known":{de:"{n} bereits importierte werden abgeglichen (die neuere Fassung gewinnt).",en:"{n} previously imported ones will be reconciled (the newer version wins)."},
  "sn.nothing":{de:"Nichts zu übernehmen.",en:"Nothing to import."},
  "sn.skipped":{de:"Übersprungen:",en:"Skipped:"},
  "sn.skipAuth":{de:"{n} Authenticator-Einträge (2FA-Geheimnisse werden nie übernommen)",en:"{n} Authenticator entries (2FA secrets are never imported)"},
  "sn.skipSheet":{de:"{n} Tabellen (Spreadsheet)",en:"{n} spreadsheets"},
  "sn.skipDupes":{de:"{n} Dubletten (Inhalt schon vorhanden)",en:"{n} duplicates (content already present)"},
  "sn.trashOver":{de:"{n} Papierkorb-Notizen (der Papierkorb fasst {m})",en:"{n} trashed notes (the trash holds {m})"},
  "sn.skipOther":{de:"{n} sonstige Elemente (Dateien, Erweiterungen, Leeres)",en:"{n} other items (files, extensions, empty ones)"},
  "sn.changed":{de:"Vereinfacht:",en:"Simplified:"},
  "sn.capBody":{de:"{n} Notizen auf {k}.000 Zeichen gekürzt",en:"{n} notes cut to {k},000 characters"},
  "sn.capItems":{de:"{n} Checklisten gekürzt (höchstens {m} Zeilen à {c} Zeichen)",en:"{n} checklists cut (at most {m} lines of {c} characters)"},
  "sn.lostTables":{de:"{n} Tabellen als Textzeilen",en:"{n} tables as text lines"},
  "sn.lostImages":{de:"{n} Bilder, Dateien oder Einbettungen nur als Platzhalter",en:"{n} images, files or embeds as placeholders only"},
  "sn.archived":{de:"{n} archivierte Notizen als normale Notizen",en:"{n} archived notes as ordinary notes"},
  "sn.hint":{de:"Danach die entschlüsselte Backup-Datei löschen — sie ist Klartext.",en:"Afterwards delete the decrypted backup file — it is plain text."},
  "sn.done":{de:"Übernommen: {a} neu, {u} aktualisiert, {t} in den Papierkorb. Jetzt die Backup-Datei löschen.",en:"Imported: {a} new, {u} updated, {t} into the trash. Now delete the backup file."},
  "sn.doneToast":{de:"Standard-Notes-Import fertig",en:"Standard Notes import done"},
  "dlg.rename":{de:"Umbenennen",en:"Rename"},
  "dlg.catPh":{de:"Neuer Name (leer = ohne Kategorie)",en:"New name (empty = no category)"},"dlg.catPhSel":{de:"Kategorie (leer = ohne)",en:"Category (empty = none)"},
  "chip.rename":{de:"Kategorie umbenennen",en:"Rename category"},
  "confirm.renameCat1":{de:"Kategorie „{c}“ umbenennen? Betrifft 1 Notiz. Gibt es den neuen Namen schon, wird die Notiz dort eingeordnet. Leer lassen heißt „ohne Kategorie“.",en:"Rename category “{c}”? Affects 1 note. If the new name already exists, the note joins that category. Leave empty for “no category”."},
  "toast.catRenamed1":{de:"1 Notiz jetzt in „{c}“",en:"1 note now in “{c}”"},
  "toast.catCleared1":{de:"1 Notiz jetzt ohne Kategorie",en:"1 note now without category"},
  "confirm.renameCat":{de:"Kategorie „{c}“ umbenennen? Betrifft {n} Notizen (auch im Papierkorb). Gibt es den neuen Namen schon, werden die Notizen dort eingeordnet. Leer lassen heißt „ohne Kategorie“.",en:"Rename category “{c}”? Affects {n} notes (including the trash). If the new name already exists, the notes join that category. Leave empty for “no category”."},
  "toast.catRenamed":{de:"{n} Notizen jetzt in „{c}“",en:"{n} notes now in “{c}”"},
  "toast.catCleared":{de:"{n} Notizen jetzt ohne Kategorie",en:"{n} notes now without category"},
  "dlg.ok":{de:"OK",en:"OK"},
  "dlg.cancel":{de:"Abbrechen",en:"Cancel"},
  "dlg.useAnyway":{de:"Trotzdem verwenden",en:"Use anyway"},
  "dlg.tryAnyway":{de:"Trotzdem versuchen",en:"Try anyway"},
  "dlg.convert":{de:"Umwandeln",en:"Convert"},
  "dlg.remove":{de:"Entfernen",en:"Remove"},
  "dlg.toTrash":{de:"In den Papierkorb",en:"Move to trash"},
  "dlg.deleteForever":{de:"Endgültig löschen",en:"Delete permanently"},
  "dlg.disable":{de:"Deaktivieren",en:"Disable"},
  "dlg.discard":{de:"Verwerfen",en:"Discard"},
  "confirm.bigKdf":{de:"Die Datei verlangt {m} MiB Arbeitsspeicher für Argon2 — das kann auf dem Handy abstürzen. Trotzdem versuchen?",en:"The file demands {m} MiB of memory for Argon2 — this may crash on a phone. Try anyway?"},
  "confirm.weakPass":{de:"Diese Passphrase ist vorhersagbar ({why}).\n\nSie schützt auch jedes Backup — eine gestohlene Backup-Datei lässt sich offline beliebig oft durchprobieren. Besser: der Vorschlag-Button (sechs Würfelwörter).\n\nTrotzdem verwenden?",en:"This passphrase is predictable ({why}).\n\nIt also protects every backup — a stolen backup file can be guessed offline as often as an attacker likes. Better: the suggest button (six dice words).\n\nUse it anyway?"},
  "confirm.weakPassCp":{de:"Diese Passphrase ist vorhersagbar ({why}).\n\nSie schützt auch jedes künftige Backup — eine gestohlene Backup-Datei lässt sich offline beliebig oft durchprobieren. Besser: sechs Würfelwörter wie beim Einrichten.\n\nTrotzdem verwenden?",en:"This passphrase is predictable ({why}).\n\nIt also protects every future backup — a stolen backup file can be guessed offline as often as an attacker likes. Better: six dice words as in the setup.\n\nUse it anyway?"},
  "bk.done":{de:"Backup gespeichert: {n}",en:"Backup saved: {n}"},
  "bk.doneNative":{de:"Backup geschrieben nach Dokumente: {n}",en:"Backup written to Documents: {n}"},
  "bk.doneShare":{de:"Backup über den Teilen-Dialog bereitgestellt: {n} — dort ein Ziel wählen (Dateien, Syncthing …).",en:"Backup offered via the share sheet: {n} — pick a destination there (Files, Syncthing …)."},
  "bk.failed":{de:"Backup fehlgeschlagen: {e}",en:"Backup failed: {e}"},
  "bk.none":{de:"Noch kein Backup. Sicherung › Backup erstellen.",en:"No backup yet. Backup › Create backup."},
  "bk.stale":{de:"Letztes Backup vor {d} Tagen — seitdem {n} Änderung(en).",en:"Last backup {d} days ago — {n} change(s) since."},
  "bk.last":{de:"Letztes Backup: {d}",en:"Last backup: {d}"},
  "bk.readErr":{de:"Datei konnte nicht gelesen werden.",en:"Could not read the file."},
  "imp.deferred":{de:"Datei gewählt — zum Importieren entsperren.",en:"File chosen — unlock to import."},
  "imp.again":{de:"Import wegen Sperre abgebrochen — Datei bitte erneut wählen.",en:"Import cancelled by the lock — please choose the file again."},
  "imp.expired":{de:"Gewählte Datei verfallen (5 Minuten) — bitte erneut wählen.",en:"Chosen file expired (5 minutes) — please choose it again."},
  "bk.merged":{de:"Zusammengeführt: {a} neu, {u} aktualisiert, {d} gelöscht ({t} Löschmarken in der Datei).",en:"Merged: {a} new, {u} updated, {d} deleted ({t} deletion markers in the file)."},
  "bk.wiped":{de:"{n} eigene Papierkorb-Notizen wurden dabei geleert.",en:"{n} of your own trash notes were emptied in the process."},
  "bk.mergeFail":{de:"Falsche Passphrase oder beschädigte Datei.",en:"Wrong passphrase or damaged file."},
  "about":{de:"Alien Notes v{v} · Argon2id m={m} MiB t={t} p={p} · AES-256-GCM",en:"Alien Notes v{v} · Argon2id m={m} MiB t={t} p={p} · AES-256-GCM"},
  "pass.s0":{de:"zu kurz (mind. 12 Zeichen)",en:"too short (min. 12 characters)"},
  "pass.s1":{de:"okay — länger ist besser",en:"okay — longer is better"},
  "pass.s2":{de:"stark",en:"strong"},
  "pass.s3":{de:"sehr stark",en:"very strong"},
  "pass.est":{de:"Schätzung: {s}",en:"estimate: {s}"},"pass.has":{de:"enthält {why}",en:"contains {why}"},
  "pass.weak":{de:"vorhersagbar: {why}",en:"predictable: {why}"},
  "why.repeat":{de:"Wiederholung",en:"repetition"},"why.seq":{de:"Zeichenfolge",en:"sequence"},"why.keyboard":{de:"Tastaturfolge",en:"keyboard pattern"},
  "why.year":{de:"Jahreszahl",en:"year"},"why.common":{de:"häufiges Wort",en:"common word"},"why.digits":{de:"nur Ziffern",en:"digits only"},
  "why.variety":{de:"wenige verschiedene Zeichen",en:"few distinct characters"},
  "nocrypto":{de:"Dieser Browser unterstützt kein WebCrypto/WebAssembly oder läuft nicht im sicheren Kontext. Bitte die App verwenden oder die Seite über https:// bzw. localhost öffnen.",en:"This browser lacks WebCrypto/WebAssembly or is not a secure context. Please use the app or open the page via https:// or localhost."}
};
const _qsLang = new URLSearchParams(window.location.search).get('lang');
let LANG = (_qsLang==='de'||_qsLang==='en') ? _qsLang
  : (function(){ try{ const l=localStorage.getItem(LANG_KEY); return ['de','en'].includes(l)?l:((navigator.language||'de').toLowerCase().indexOf('de')===0?'de':'en'); }catch(_){ return 'de'; } })();
const _i18nCache = new WeakMap();
function tr(key, params){ const e=T[key]; const s=e?(e[LANG]!==undefined?e[LANG]:e.de):key;
  return params?s.replace(/\{(\w+)\}/g,(m,k)=>Object.prototype.hasOwnProperty.call(params,k)?String(params[k]):m):s; }   // EIN Durchlauf, kein Ketten-Ersetzen
function applyI18n(){
  // title/aria-label seit v1.14 (Kit H-6, Alien Pass v1.22 a-9): vorher blieben Tooltips und Screenreader-Namen im Englischen deutsch
  document.querySelectorAll('[data-i18n],[data-i18n-html],[data-i18n-ph],[data-i18n-title],[data-i18n-aria]').forEach(el=>{
    let c=_i18nCache.get(el); if(!c){ c={}; _i18nCache.set(el,c); }
    [['data-i18n','textContent'],['data-i18n-html','innerHTML'],['data-i18n-ph','placeholder'],['data-i18n-title','title'],['data-i18n-aria','ariaLabel']].forEach(([attr,prop])=>{
      const key=el.getAttribute(attr); if(!key) return;
      if(c[prop]===undefined) c[prop]=el[prop];   // Original (DE) merken
      const en=I18N[key]; el[prop]=(LANG==='en'&&en!==undefined)?en:c[prop];
    });
  });
  document.documentElement.setAttribute('lang',LANG);
  const lb=document.getElementById('lang-btn'); if(lb) lb.textContent=(LANG==='de'?'DE':'EN');
  const dl=document.getElementById('donate-link'); if(dl) dl.href='https://alien-investor.org/'+(LANG==='en'?'en/':'')+'spenden.html';   // Desktop-Hülle: genau diese zwei in LINKS
  document.querySelectorAll('.pw-eye').forEach(b=>{ b.title=tr('pw.toggle'); });
  if(typeof App!=='undefined'&&App.syncCombos) App.syncCombos();   // Optionen tragen data-i18n → Knopfbeschriftung nachziehen
}
function setLang(l){ LANG=l; try{ localStorage.setItem(LANG_KEY,l); }catch(_){ } applyI18n(); if(typeof App!=='undefined'&&App.relabel) App.relabel(); }

/* === VAULT-FORMAT BEGIN ===
   Reine Funktionen ohne DOM: Bytes/Base64/Base32, Zufall, Argon2id-Schlüsselhierarchie,
   Dateiformat AINV1, Sanitizer (Notizen + Checklisten), Merge, Papierkorb, TOTP (Aegis-Hürde), Passphrase-Prüfung.
   roundtrip-test.mjs evaluiert GENAU diesen Textabschnitt in Node (keine Nachbildung).
   Wortgleich aus Alien Pass v1.8 übernommen — geändert sind nur Magic, Feldliste/Caps des Eintrags, Sperr-Defaults;
   weggefallen sind Generator (Zeichen-Modus), CSV-/Proton-/ZIP-/PGP-Import. */
const enc = new TextEncoder(), dec = new TextDecoder();
function bufToB64(buf){let b='';const u=new Uint8Array(buf);for(let i=0;i<u.length;i++)b+=String.fromCharCode(u[i]);return btoa(b);}
function b64ToBuf(b64){const s=atob(b64);const u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer;}
function b64Bytes(s){ if(typeof s!=='string'||!/^[A-Za-z0-9+/]*={0,2}$/.test(s)) return null; try{ return new Uint8Array(b64ToBuf(s)); }catch(_){ return null; } }
const B32A='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32Encode(bytes){let bits=0,val=0,out='';for(const b of bytes){val=(val<<8)|b;bits+=8;while(bits>=5){out+=B32A[(val>>>(bits-5))&31];bits-=5;}}if(bits>0)out+=B32A[(val<<(5-bits))&31];return out;}
function base32Decode(str){str=str.toUpperCase().replace(/=+$/,'').replace(/\s/g,'');let bits=0,val=0;const out=[];for(const c of str){const idx=B32A.indexOf(c);if(idx<0)continue;val=(val<<5)|idx;bits+=5;if(bits>=8){out.push((val>>>(bits-8))&0xff);bits-=8;}}return new Uint8Array(out);}
function rand(n){ return crypto.getRandomValues(new Uint8Array(n)); }
// Gleichverteilt in [0,n) ohne Modulo-Bias (Rejection-Sampling über 32-Bit-Werte)
function randInt(n){ if(!Number.isInteger(n)||n<=0||n>0x100000000) throw new Error('range'); const limit=Math.floor(0x100000000/n)*n; const buf=new Uint32Array(1); for(;;){ crypto.getRandomValues(buf); if(buf[0]<limit) return buf[0]%n; } }
function cryptoId(){ return Array.from(rand(8),b=>b.toString(16).padStart(2,'0')).join(''); }
function passBytes(p){ return enc.encode(String(p).normalize('NFKC')); }

/* ---------- Dateiformat AINV1 + Schlüsselhierarchie ----------
   KEK = Argon2id(Passphrase) verpackt den zufälligen DEK (AES-KW-frei: AES-GCM wrapKey mit AAD).
   AAD bindet magic/ver/KDF-Parameter/Salt + Rolle (wrap|body) — aus DEKODIERTEN Werten kanonisch
   erzeugt, auf Lese- UND Schreibpfad identisch.
   Eigenes Magic gegenüber Alien Pass (AIPV1): Alien Pass weist eine Notizen-Datei ab und umgekehrt — die Apps teilen
   nie Schlüssel oder Slots, auch wenn der Nutzer dieselbe Passphrase wählt. */
// FILE_VER 2 seit v1.14 (Notiztyp „Skizze“): 1.13 und älter weisen die Datei als „neuere App-Version“ ab, statt Skizzen beim Abgleich still zu leeren
// (sie machten aus einem unbekannten Typ eine leere Textnotiz, und die gekürzte Fassung gewann bei gleichem updated). Gelesen werden 1 und 2.
// KEY_VER: die Schlüssel-Rollen (wrap, bio, pin und damit wrapTag) tragen weiter die 1 — sonst wären Passphrasen-, Fingerabdruck- und PIN-Slot jeder
// bestehenden Datei ungültig (persistOnce wickelt nie neu ein, kein KEK im RAM). Nur die Body-AAD trägt die Dateiversion: ein gedrehtes ver im Kopf
// scheitert so am Entschlüsseln. Die Version reist am Body-Objekt mit (parseFile → body.ver, encryptBody → ver:FILE_VER, serializeFile schreibt body.ver).
const MAGIC='AINV1', FILE_VER=2, KEY_VER=1, FILE_VERS=[1,2];
const KDF_DEFAULT={m:65536,t:3,p:1};
const KDF_BOUNDS={mMin:8192,mMax:262144,tMin:1,tMax:16,pMin:1,pMax:4,budget:786432};
const KDF_CONFIRM_M=131072;
// MAX_ENTRIES 5.000 statt 10.000 (Alien Pass): ein Eintrag darf bis zu 100 KB Text tragen; die tragende Grenze ist die
// Dateigröße (MAX_FILE_BYTES) und die localStorage-Quota des Geräts — persist() muss das Schreiben nachprüfen.
const MAX_FILE_BYTES=20*1024*1024, MAX_ENTRIES=5000;
// Lesegrenze doppelt so hoch wie die Schreibgrenze: eine Datei, die über 20 MB geraten ist, lässt sich noch öffnen und durch Löschen schrumpfen
// (Gerätetest 24.09.2026: 200 × 100 KB wurden geschrieben, dann „Datei zu groß“ beim Entsperren). Wachstum über MAX_FILE_BYTES lehnt persist() ab.
const MAX_READ_BYTES=2*MAX_FILE_BYTES;
function kdfOk(k){ const B=KDF_BOUNDS; return !!k && Number.isInteger(k.m)&&Number.isInteger(k.t)&&Number.isInteger(k.p)
  && k.m>=B.mMin&&k.m<=B.mMax && k.t>=B.tMin&&k.t<=B.tMax && k.p>=B.pMin&&k.p<=B.pMax && k.m*k.t<=B.budget; }
function aad(kdf, role, ver){ return enc.encode(`${MAGIC}|${ver===undefined?KEY_VER:ver}|argon2id|${kdf.m}|${kdf.t}|${kdf.p}|${bufToB64(kdf.salt)}|${role}`); }
async function argon2Raw(pass, kdf){
  if(!kdfOk(kdf)) throw new Error('kdfbounds');
  const raw=await globalThis.hashwasm.argon2id({password:pass, salt:kdf.salt, parallelism:kdf.p, iterations:kdf.t, memorySize:kdf.m, hashLength:32, outputType:'binary'});
  if(pass instanceof Uint8Array) pass.fill(0);
  return raw;
}
async function deriveKek(pass, kdf){
  const raw=await argon2Raw(pass, kdf);
  const key=await crypto.subtle.importKey('raw', raw, {name:'AES-GCM'}, false, ['wrapKey','unwrapKey']);
  raw.fill(0); return key;
}
function newDek(){ return crypto.subtle.generateKey({name:'AES-GCM',length:256}, true, ['encrypt','decrypt']); }
// Rolle 'wrap' = Passphrase-Slot in der Datei; 'bio' = Fingerabdruck-Slot (außerhalb der Datei, an denselben Header gebunden)
async function wrapDek(dek, kek, kdf, role){ const iv=rand(12); const ct=new Uint8Array(await crypto.subtle.wrapKey('raw', dek, kek, {name:'AES-GCM', iv, additionalData:aad(kdf,role||'wrap')})); return {iv, ct}; }
function unwrapDek(wrap, kek, kdf, extractable, role){ return crypto.subtle.unwrapKey('raw', wrap.ct, kek, {name:'AES-GCM', iv:wrap.iv, additionalData:aad(kdf,role||'wrap')}, {name:'AES-GCM',length:256}, !!extractable, ['encrypt','decrypt']); }
/* Fingerabdruck-Slot: 32 Byte Zufall (nur der Android-Keystore gibt sie nach Fingerabdruck heraus) werden als nicht
   extrahierbarer Wrap-Schlüssel importiert; der Blob {iv,ct} liegt unter 'ai-notes-bio' und wird NIE exportiert. */
function bioKey(raw){ if(!(raw instanceof Uint8Array)||raw.length!==32) throw new Error('biokey'); return crypto.subtle.importKey('raw', raw, {name:'AES-GCM'}, false, ['wrapKey','unwrapKey']); }
// `w` = b64 des Passphrase-Wrap-Ciphertexts, für den der Slot erzeugt wurde: doBio übernimmt f.wrap nur, wenn es dazu passt —
// sonst könnte ein manipulierter wrap in der Datei per Fingerabdruck-Sitzung stillschweigend weitergeschrieben und in jedes Backup kopiert werden (Audit run-3 #3)
// `wi` (v1.8, Audit run-8 #1) = b64 der Wrap-IV, OPTIONAL: Slots von ≤ v1.7 tragen nur `w` und laufen unverändert weiter; neue Slots binden
// IV + Ciphertext, damit eine gekippte IV nicht ungeprüft in die Sitzung und mit dem nächsten persist() in Datei und Backups wandert.
// `k` (v1.14, Release-Audit run-12 a2-1) = KDF-Kopf der Datei als AAD-Zeichenkette der Rolle wrap, OPTIONAL wie `wi`: ein verändertes m/t/p/Salz ließ das
// Auspacken des Fingerabdruck-Slots an der AAD scheitern, doBio hielt das für einen ungültigen Schlüssel und löschte Blob und Keystore-Slot (auch nach dem
// Zurückspielen des Backups blieb er weg). Mit `k` landet ein veränderter Kopf im wrapMismatch-Zweig: Slot bleibt, ehrliche Meldung. Nur Kopfdaten, kein Geheimnis.
function parseBioBlob(raw){ if(typeof raw!=='string'||raw.length>512) return null; let o; try{ o=JSON.parse(raw); }catch(_){ return null; } if(!o||typeof o!=='object') return null; const iv=b64Bytes(o.iv), ct=b64Bytes(o.ct), w=b64Bytes(o.w); if(!(iv&&iv.length===12&&ct&&ct.length===48&&w&&w.length===48)) return null;
  let k=null; if(o.k!==undefined&&o.k!==null){ if(typeof o.k!=='string'||!o.k||o.k.length>200) return null; k=o.k; }
  if(o.wi===undefined||o.wi===null) return {iv,ct,w:o.w,wi:null,k}; const wi=b64Bytes(o.wi); return (wi&&wi.length===12)?{iv,ct,w:o.w,wi:o.wi,k}:null; }
function serializeBioBlob(blob, wrapCt, wrapIv, kdf){ if(!(wrapCt instanceof Uint8Array)||wrapCt.length!==48) throw new Error('bioblob'); if(wrapIv!==undefined&&!(wrapIv instanceof Uint8Array&&wrapIv.length===12)) throw new Error('bioblob');
  const o={iv:bufToB64(blob.iv), ct:bufToB64(blob.ct), w:bufToB64(wrapCt)}; if(wrapIv) o.wi=bufToB64(wrapIv); if(kdf) o.k=dec.decode(aad(kdf,'wrap')); return JSON.stringify(o); }
// Passt der Passphrase-Slot der Datei zum Fingerabdruck-Blob? Ciphertext immer, IV und KDF-Kopf nur wenn der Blob sie kennt (Übergang ≤ v1.7 bzw. ≤ v1.13)
function bioWrapOk(blob, wrap, kdf){ return !!blob&&!!wrap&&blob.w===bufToB64(wrap.ct)&&(!blob.wi||blob.wi===bufToB64(wrap.iv))&&(!blob.k||(!!kdf&&blob.k===dec.decode(aad(kdf,'wrap')))); }
// Bindung des PIN-Slots (nur RAM) an die Datei: KDF-Header (m/t/p/Salz über die AAD-Zeichenkette) + Wrap-IV + Wrap-Ciphertext — jede Abweichung
// heißt „Datei geändert“, nie „falsche PIN“ (Audit run-8 #1/#10)
function wrapTag(kdf, wrap){ return dec.decode(aad(kdf,'wrap'))+'|'+bufToB64(wrap.iv)+'|'+bufToB64(wrap.ct); }
// Body-JSON: „hide“ (v1.1 Punkt 6) steht nur in der Datei, wenn es wahr ist — fehlt = false (sanitizeEntry). Sonst wüchse JEDE bestehende Notiz beim
// ersten Speichern um 13 Byte, und bei einer übergroßen Datei fräße das die 4-KB-Toleranz fürs Löschen (verify-store [7], 200 × 100 KB). Ein
// Eintragsfeld heißt nie anders als hier gelistet, Titel/Text sind Werte, keine Schlüssel — der Replacer trifft nur das Feld.
// Ebenso „sk“ (v1.14): steht nur bei Skizzen mit Strichen in der Datei, fehlt = [] — sonst wüchse jede Notiz um 8 Byte.
function bodyJson(obj){ return JSON.stringify(obj,(k,v)=>(k==='hide'&&v===false)||(k==='sk'&&Array.isArray(v)&&v.length===0)?undefined:v); }
async function encryptBody(obj, dek, kdf){ const iv=rand(12); const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(kdf,'body',FILE_VER)}, dek, enc.encode(bodyJson(obj)))); return {iv,ct,ver:FILE_VER}; }
// JSON-Fehler NACH erfolgreicher Entschlüsselung heißt 'format' (Inhalt), nicht falscher Schlüssel — die Pforten zählen dann keinen Fehlversuch (v1.14)
// GCM-Fehler am Body heißt 'body' (v1.14, run-12 a-1): alle Aufrufer erreichen decryptBody erst nach gelungenem unwrapDek, der Schlüssel stimmte also —
// Kopf (z. B. gedrehte Version) oder Body wurden verändert. Die Pforten zählen dann keinen Fehlversuch und behalten Fingerabdruck- und PIN-Slot.
async function decryptBody(body, dek, kdf){ if(!FILE_VERS.includes(body.ver)) throw new Error('format');
  let pt; try{ pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:body.iv,additionalData:aad(kdf,'body',body.ver)}, dek, body.ct); }catch(_){ throw new Error('body'); } try{ return JSON.parse(dec.decode(pt)); }catch(_){ throw new Error('format'); } }
function serializeFile(kdf, wrap, body){ if(!FILE_VERS.includes(body.ver)) throw new Error('format');   // Kopf = Version der Body-AAD, nie auseinander
  return JSON.stringify({magic:MAGIC, ver:body.ver,
    kdf:{name:'argon2id', m:kdf.m, t:kdf.t, p:kdf.p, salt:bufToB64(kdf.salt)},
    wrap:{iv:bufToB64(wrap.iv), ct:bufToB64(wrap.ct)},
    body:{iv:bufToB64(body.iv), ct:bufToB64(body.ct)}});
}
// Prüft Struktur + Grenzen VOR jeder KDF-Arbeit. Wirft Error('format'|'newer'|'kdfbounds'|'toolarge').
function parseFile(raw){
  if(typeof raw!=='string') throw new Error('format');
  if(raw.length>MAX_READ_BYTES) throw new Error('toolarge');
  let f; try{ f=JSON.parse(raw); }catch(_){ throw new Error('format'); }
  if(!f||typeof f!=='object'||f.magic!==MAGIC) throw new Error('format');
  if(!FILE_VERS.includes(f.ver)) throw new Error((Number.isInteger(f.ver)&&f.ver>FILE_VER)?'newer':'format');
  const k=f.kdf; if(!k||typeof k!=='object'||k.name!=='argon2id') throw new Error('format');
  const kdf={m:k.m, t:k.t, p:k.p, salt:b64Bytes(k.salt)};
  if(!kdf.salt||kdf.salt.length!==16) throw new Error('format');
  if(!kdfOk(kdf)) throw new Error('kdfbounds');
  const wrap={iv:b64Bytes(f.wrap&&f.wrap.iv), ct:b64Bytes(f.wrap&&f.wrap.ct)};
  const body={iv:b64Bytes(f.body&&f.body.iv), ct:b64Bytes(f.body&&f.body.ct), ver:f.ver};
  if(!wrap.iv||wrap.iv.length!==12||!wrap.ct||wrap.ct.length!==48) throw new Error('format');
  if(!body.iv||body.iv.length!==12||!body.ct||body.ct.length<16) throw new Error('format');
  return {kdf, wrap, body};
}

/* ---------- Vault-Objekt, Sanitizer, Merge ---------- */
const VAULT_VERSION=1;
// Sperre lockerer als Alien Pass (Konzept Abschnitt 4), dieselbe Mechanik: Idle-Timer (Minuten, 0 = aus) ab Werk AUS,
// Hintergrund-Sperre (Sekunden, 0 = sofort) ab Werk 30 min, zusätzlich Stufe BG_NEVER („nie“: DEK bleibt im RAM, bis das System
// den Prozess beendet — die Datei bleibt trotzdem immer verschlüsselt). clipClear 0 = nur beim Sperren (Auto-Löschen aus).
// secure = FLAG_SECURE (kein Screenshot, schwarze Vorschau im App-Umschalter), ab Werk an, abschaltbar (Entscheidung 24.09.2026).
const BG_NEVER=-1;
const SETTINGS_ALLOWED={autolock:[0,1,2,5,15], bgLock:[0,60,300,1800,BG_NEVER], clipClear:[0,15,30,60], secure:[0,1]};
const SETTINGS_DEFAULT={autolock:0, bgLock:1800, clipClear:30, secure:1};
const TOMBSTONE_DAYS=365, MAX_TOMBSTONES=2000;   // Löschmarken zählen NICHT zum Eintrags-Cap, sind aber separat begrenzt
// Papierkorb (aus Alien Pass v1.5): Inhalt gelöschter Einträge bleibt TRASH_DAYS erhalten, höchstens MAX_TRASH Stück.
// TRASH_DAYS MUSS < TOMBSTONE_DAYS sein — sonst könnte der ALTERS-Zweig von purgeTombstones einen
// Papierkorb-Eintrag MIT Inhalt droppen, statt ihn vorher auf die Löschmarke zurückzuschneiden.
// Der ANZAHL-Zweig ist damit NICHT abgedeckt; er zählt seit Audit run-5 nur noch gewipte Marken.
// MAX_TRASH ist die tragende Grenze, nicht Kosmetik: eine Notiz kann bis zu 100 KB tragen — der Papierkorb kann damit
// mehr wiegen als alle lebenden Einträge; die localStorage-Quota des Geräts ist die eigentliche Schranke (persist() prüft nach).
const TRASH_DAYS=30, MAX_TRASH=200;
const UNDO_MS=6000;   // so lange steht „Rückgängig“ nach dem Löschen im Toast
function emptyVault(){ return {version:VAULT_VERSION, entries:[], settings:Object.assign({},SETTINGS_DEFAULT), totp:null, meta:{lastBackup:null, lastBackupCount:0}}; }
const ID_RE=/^[0-9a-f]{16}$/;
// Eintrag = Notiz ('text': body mit Zeilenumbrüchen), Checkliste ('list': items) oder Skizze ('sketch': sk, v1.14). issuer/label gehören zur Aegis-Hürde (TOTP).
const CAPS={title:200,body:100000,item:500,cat:40,issuer:100,label:200};
const ITEMS_MAX=200;   // Checklisten-Zeilen je Eintrag
const ENTRY_TYPES=['text','list','sketch'];
/* Skizze (v1.14): Striche als Vektoren in einer logischen Fläche SK_W × SK_H (3:4), nur Ganzzahlen. Ein Strich = [art, stärke, strichart, farbe, x0, y0, x1, y1, …]:
   art 0 Freihand (1…SK_PTS Punkte), 1 Linie, 2 Pfeil, 3 Rechteck, 4 Ellipse, 5 Dreieck, 6 Sechseck (Formen genau 2 Punkte: Start und Ende des aufgezogenen
   Rahmens; Dreieck/Sechseck regelmäßig darin eingepasst); stärke 0–2 (SK_WIDTH), strichart 0 durchgezogen / 1 gestrichelt, farbe 0–3 (Cyan, Gelb, Rot,
   Weiß aus dem Theme). Grenzen werden VOR jeder Schleife geprüft, jede Abweichung weist ab (nie klemmen). Die Byte-Größe ist durch die Zählgrenzen
   gedeckelt (≤ SK_TOTAL·10 + SK_STROKES·12 Zeichen < SK_BYTES); der Schreiber (commitEditor) prüft SK_BYTES zusätzlich. */
const SK_W=1200, SK_H=1600, SK_STROKES=1000, SK_PTS=1500, SK_TOTAL=20000, SK_BYTES=220000, SK_KINDS=7, SK_SIZES=3, SK_COLORS=4, SK_GRID=50, SK_WIDTH=[4,9,18];
const SK_NONE=Object.freeze([]);   // sk aller Nicht-Skizzen: EIN gemeinsames leeres Array (der Verlauf vergleicht per ===)
function sanitizeSketch(sk){
  if(!Array.isArray(sk)||sk.length>SK_STROKES) return null;
  const out=[]; let total=0;
  for(let i=0;i<sk.length;i++){ const s=sk[i];
    if(!Array.isArray(s)) return null; const n=s.length;
    if(n<6||n>4+2*SK_PTS||n%2) return null;                                   // Kopf + 1…SK_PTS Punkte, gerade Anzahl
    const k=s[0], w=s[1], d=s[2], c=s[3];
    if(!Number.isInteger(k)||k<0||k>=SK_KINDS||!Number.isInteger(w)||w<0||w>=SK_SIZES||(d!==0&&d!==1)||!Number.isInteger(c)||c<0||c>=SK_COLORS) return null;
    if(k!==0&&n!==8) return null;                                             // Formen: genau Start und Ende
    total+=(n-4)/2; if(total>SK_TOTAL) return null;                           // laufend gezählt, Abbruch vor den Koordinaten
    for(let j=4;j<n;j+=2){ const x=s[j], y=s[j+1]; if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>SK_W||y<0||y>SK_H) return null; }
    out.push(Object.freeze(s.slice()));                                       // frisch, nur die Zahlen (keine fremden Eigenschaften)
  }
  return Object.freeze(out);
}
// Zeichenhelfer (rein, unter Node getestet): Gitter, Formpunkte, Vereinfachen, Treffertest des Radierers
const skSnap=(v,max)=>Math.max(0,Math.min(max,Math.round(v/SK_GRID)*SK_GRID));
// Eckpunkte einer Form (Gleitkomma, nur zum Zeichnen/Treffen). Dreieck (Spitze oben) und Sechseck (flach oben) regelmäßig, eingepasst und mittig im Rahmen.
function skShape(k,x0,y0,x1,y1){ const l=Math.min(x0,x1), r=Math.max(x0,x1), t=Math.min(y0,y1), b=Math.max(y0,y1), w=r-l, h=b-t, cx=(l+r)/2, cy=(t+b)/2;
  if(k===1||k===2) return [[x0,y0],[x1,y1]];
  if(k===3) return [[l,t],[r,t],[r,b],[l,b],[l,t]];
  if(k===4){ const pts=[]; for(let i=0;i<=48;i++){ const a=i/48*2*Math.PI; pts.push([cx+w/2*Math.cos(a),cy+h/2*Math.sin(a)]); } return pts; }
  if(k===5){ const a=Math.min(w,h*2/Math.sqrt(3)), th=a*Math.sqrt(3)/2; return [[cx,cy-th/2],[cx+a/2,cy+th/2],[cx-a/2,cy+th/2],[cx,cy-th/2]]; }
  if(k===6){ const rr=Math.min(w/2,h/Math.sqrt(3)), pts=[]; for(let i=0;i<=6;i++){ const a=i*Math.PI/3; pts.push([cx+rr*Math.cos(a),cy+rr*Math.sin(a)]); } return pts; }
  return []; }
// Freihand vereinfachen: ganzzahlig, in der Fläche, ohne Doppelpunkte (Mindestabstand 2), dann Ramer-Douglas-Peucker (eps 1,5) — Anfang und Ende bleiben
function skSimplify(pts){ const q=[]; for(let i=0;i+1<pts.length;i+=2){ const x=Math.max(0,Math.min(SK_W,Math.round(pts[i]))), y=Math.max(0,Math.min(SK_H,Math.round(pts[i+1])));
    if(!Number.isFinite(x)||!Number.isFinite(y)) continue; const n=q.length; if(n&&Math.hypot(x-q[n-2],y-q[n-1])<2&&i+2<pts.length) continue; q.push(x,y); }
  const m=q.length/2; if(m<=2) return q; const keep=new Uint8Array(m); keep[0]=keep[m-1]=1; const st=[[0,m-1]];
  while(st.length){ const [a,b]=st.pop(); let dm=0, im=-1; const ax=q[2*a], ay=q[2*a+1], bx=q[2*b], by=q[2*b+1], L=Math.hypot(bx-ax,by-ay);
    for(let i=a+1;i<b;i++){ const px=q[2*i], py=q[2*i+1]; const dd=L?Math.abs((bx-ax)*(ay-py)-(ax-px)*(by-ay))/L:Math.hypot(px-ax,py-ay); if(dd>dm){ dm=dd; im=i; } }
    if(im>0&&dm>1.5){ keep[im]=1; st.push([a,im],[im,b]); } }
  const out=[]; for(let i=0;i<m;i++) if(keep[i]) out.push(q[2*i],q[2*i+1]); return out; }
// Abstand Punkt–Strecke
function skSeg(px,py,ax,ay,bx,by){ const dx=bx-ax, dy=by-ay, L=dx*dx+dy*dy; let t=L?((px-ax)*dx+(py-ay)*dy)/L:0; t=Math.max(0,Math.min(1,t)); return Math.hypot(px-(ax+t*dx),py-(ay+t*dy)); }
// Trifft der Radierer bei (x,y) mit Toleranz tol den Strich? (Stärke/2 kommt dazu)
function skHit(s,x,y,tol){ const lim=tol+SK_WIDTH[s[1]]/2; let pts;
  if(s[0]===0){ pts=[]; for(let j=4;j<s.length;j+=2) pts.push([s[j],s[j+1]]); } else pts=skShape(s[0],s[4],s[5],s[6],s[7]);
  if(pts.length===1) return Math.hypot(x-pts[0][0],y-pts[0][1])<=lim;
  for(let i=1;i<pts.length;i++) if(skSeg(x,y,pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1])<=lim) return true;
  return false; }
function str(v,cap){ return typeof v==='string' ? v.slice(0,cap) : ''; }
// Einzeilige Anzeigetexte (Titel, Kategorie, Checklisten-Zeile): Steuer-, Nullbreiten- und Bidi-Zeichen raus, Whitespace auf ein Leerzeichen, getrimmt
const CTRL_RE=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g;   // Tab/LF/CR bleiben für den Whitespace-Kollaps
function line(v,cap){ return str(v,cap).replace(CTRL_RE,'').replace(/\s+/g,' ').trim(); }
function entryType(t){ return ENTRY_TYPES.includes(t)?t:'text'; }
// Checklisten-Zeilen: frisches Array aus {text,done}; text über line() (einzeilig), leere Zeilen fallen weg, done nur echtes true,
// höchstens ITEMS_MAX, Reihenfolge bleibt; kaputt → [] (nie null — Tombstone/Whitelist stabil).
function sanitizeItems(list){ if(!Array.isArray(list)) return []; const out=[];
  for(const x of list){ if(!x||typeof x!=='object'||Array.isArray(x)) continue; const text=line(x.text,CAPS.item); if(!text) continue; out.push({text, done:x.done===true}); if(out.length>=ITEMS_MAX) break; }
  return out; }
// Dubletten-Schlüssel für Importe (Typ + identischer Inhalt der tragenden Felder inkl. Kategorie)
// Kanonisch, bewusst OHNE id/Zeitstempel/fav/pinned/md — sonst verdoppelte ein Re-Import jeden Eintrag, an dem nur der Pin oder die
// Markdown-Ansicht geändert wurde. Zwei Checklisten, die sich nur im Haken unterscheiden, sind KEINE Dubletten (items zählen ganz).
function dupKey(e){ return canon({type:e.type, title:e.title, body:e.body, items:e.items||[], cat:e.cat}); }
function isoOrNull(v){ if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(v)) return null; const t=Date.parse(v); return Number.isFinite(t)?new Date(t).toISOString():null; }
function parseOtpauth(uri){
  let u; try{ u=new URL(uri); }catch(_){ return null; }
  if(u.protocol!=='otpauth:'||u.host.toLowerCase()!=='totp') return null;
  let label=''; try{ label=decodeURIComponent(u.pathname.replace(/^\/+/,'')); }catch(_){ label=u.pathname.replace(/^\/+/,''); }
  const q=u.searchParams; let issuer=q.get('issuer')||''; if(!issuer&&label.includes(':')) issuer=label.split(':')[0];
  return {secret:q.get('secret')||'', algorithm:q.get('algorithm')||'SHA1', digits:q.get('digits')||6, period:q.get('period')||30, issuer, label};
}
// Normalisiert String (Base32 oder otpauth://) oder Objekt → {secret,algorithm,digits,period,issuer,label} | null
function normalizeTotp(v){
  let o=null;
  if(typeof v==='string'){ const s=v.trim(); if(!s) return null; o=/^otpauth:\/\//i.test(s)?parseOtpauth(s):{secret:s}; }
  else if(v&&typeof v==='object'&&!Array.isArray(v)) o={secret:v.secret, algorithm:v.algorithm, digits:v.digits, period:v.period, issuer:v.issuer, label:v.label};
  if(!o||typeof o.secret!=='string') return null;
  const secret=o.secret.toUpperCase().replace(/[\s=-]/g,'');
  if(!/^[A-Z2-7]{8,256}$/.test(secret)) return null;
  const alg=String(o.algorithm==null?'SHA1':o.algorithm).toUpperCase().replace('-','');
  if(!['SHA1','SHA256','SHA512'].includes(alg)) return null;
  const digits=o.digits==null||o.digits===''?6:Number(o.digits); if(![6,7,8].includes(digits)) return null;
  const period=o.period==null||o.period===''?30:Number(o.period); if(!Number.isInteger(period)||period<15||period>300) return null;
  return {secret, algorithm:alg, digits, period, issuer:str(o.issuer,CAPS.issuer), label:str(o.label,CAPS.label)};
}
function otpauthUri(t){ const lbl=encodeURIComponent(t.label||t.issuer||'Alien Notes'); let s=`otpauth://totp/${lbl}?secret=${t.secret}`; if(t.issuer) s+=`&issuer=${encodeURIComponent(t.issuer)}`; if(t.algorithm!=='SHA1') s+=`&algorithm=${t.algorithm}`; if(t.digits!==6) s+=`&digits=${t.digits}`; if(t.period!==30) s+=`&period=${t.period}`; return s; }
// Whitelist (14 Felder, sk seit v1.14): baut ein frisches Objekt; ungültige ID → null (Aufrufer verwirft); ungültige Skizze → null (sanitizeEntries weist die
// ganze Datei ab, der Editor zeigt einen Hinweis — sanitizeEntry selbst wirft nie, der Editor-Pfad bräche sonst). hide = „Keine Vorschau“ (v1.1 Punkt 6): die Liste zeigt nur den Titel.
// GELÖSCHTE Einträge laufen durch dieselbe Whitelist wie lebende (Papierkorb) — sie behalten ihren Inhalt und
// verlieren ihn erst durch wipeTrash()/tombstone().
function sanitizeEntry(e, now){
  if(!e||typeof e!=='object'||Array.isArray(e)) return null;
  const id=typeof e.id==='string'?e.id.toLowerCase():''; if(!ID_RE.test(id)) return null;
  now=now||Date.now(); const maxT=now+120000, EPOCH='1970-01-01T00:00:00.000Z';
  let created=isoOrNull(e.created), updated=isoOrNull(e.updated), deleted=e.deleted==null||e.deleted===false?null:isoOrNull(e.deleted);
  if(!updated) updated=EPOCH;
  if(!created) created=updated;
  const tc=Math.min(Date.parse(created),maxT); let tu=Math.min(Date.parse(updated),maxT); if(tu<tc) tu=tc;
  created=new Date(tc).toISOString(); updated=new Date(tu).toISOString();
  if(e.deleted&&!deleted) deleted=updated;                       // "gelöscht" ohne brauchbares Datum → Änderungsdatum
  // Löschdatum klemmen: eine fremde Datei darf die Papierkorb-Frist nicht in die Zukunft schieben.
  if(deleted) deleted=new Date(Math.min(Date.parse(deleted),maxT)).toISOString();
  // Typ bestimmt, welche Felder tragen: text (body, Zeilenumbrüche bleiben; md = Markdown-Ansicht je Notiz), list (items)
  const type=entryType(e.type);
  const o={id, type, cat:line(e.cat,CAPS.cat), title:line(e.title,CAPS.title), body:'', items:[], sk:SK_NONE,
           fav:e.fav===true, pinned:e.pinned===true, md:type==='text'&&e.md===true, hide:e.hide===true, created, updated, deleted};
  if(type==='text') o.body=str(e.body,CAPS.body).replace(/\r\n?/g,'\n');   // Zeilenumbrüche kanonisch (Audit run-1 #8: textarea liefert nie CR)
  else if(type==='list') o.items=sanitizeItems(e.items);
  else { const sk=sanitizeSketch(e.sk===undefined?SK_NONE:e.sk); if(!sk) return null; o.sk=sk.length?sk:SK_NONE; }   // fehlendes sk = leer (bodyJson lässt [] weg)
  return o;
}
// Kanonische Serialisierung ALLER Ebenen (Array-Replacer von JSON.stringify wäre nur eine Allowlist → items:[{}])
function canon(v){ if(v===undefined||v===null||typeof v!=='object') return JSON.stringify(v===undefined?null:v); if(Array.isArray(v)) return '['+v.map(canon).join(',')+']'; return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}'; }
const liveCount=list=>list.reduce((n,e)=>n+(e.deleted?0:1),0);
function ts(v){ const t=Date.parse(v); return Number.isFinite(t)?t:0; }
// Deterministischer Gewinner: neueres updated; Gleichstand → Tombstone; sonst größerer kanonischer JSON-String.
// Unter ZWEI Löschmarken gewinnt die gewipte. Nötig, weil canon() den inhaltsvollen Stand fast immer voranstellt
// ("body":"text" > "body":"", "items":[{…}] > "items":[]) — ohne die Regel machte ein Gerät, dessen Uhr abweicht, jeden
// Wipe wieder rückgängig, und der Re-Import derselben Datei wäre nicht mehr idempotent.
// NICHT über "kleinerer canon()" abkürzen: bei einer INHALTSLOSEN Checkliste ist die gewipte Gestalt die
// größere ("type":"list" < "type":"text"). Es braucht das explizite isWiped-Prädikat.
function winner(a,b){ const ta=ts(a.updated), tb=ts(b.updated); if(ta!==tb) return ta>tb?a:b;
  if(!!a.deleted!==!!b.deleted) return a.deleted?a:b;
  if(a.deleted&&b.deleted){ const wa=isWiped(a), wb=isWiped(b); if(wa!==wb) return wa?a:b; }
  return canon(a)>=canon(b)?a:b; }
function dedupeEntries(list){ const m=new Map(); for(const e of list){ const cur=m.get(e.id); m.set(e.id, cur?winner(cur,e):e); } return [...m.values()]; }
// Cap gilt nur für LIVE-Einträge; Tombstones werden gepurgt/gekappt statt gezählt (sonst könnte eine
// fremde Datei den Tresor mit unsichtbaren Löschmarken bis an den Cap füllen und der nächste eigene Eintrag brickt ihn).
// Eintrag mit gültiger ID und Typ Skizze, den sanitizeEntry abwies: ungültige Skizze — die Datei wird abgewiesen, nichts still verworfen (v1.14)
const badSketch=e=>!!e&&typeof e==='object'&&!Array.isArray(e)&&e.type==='sketch'&&typeof e.id==='string'&&ID_RE.test(e.id.toLowerCase());
// Unbekannter Typ als Zeichenkette (gültige ID): stammt aus einer neueren Version — abweisen statt still zu Text zu machen (v1.14, run-12 a H-3: genau das
// verlor in 1.13 die Skizzen). Fehlender Typ liest sich weiter als Text.
const newerType=e=>!!e&&typeof e==='object'&&!Array.isArray(e)&&typeof e.type==='string'&&!ENTRY_TYPES.includes(e.type)&&typeof e.id==='string'&&ID_RE.test(e.id.toLowerCase());
// Vorwärts-Wächter für FELDER (v1.14, Release-Audit run-12 a2 H-1): ein Eintrag mit gültiger ID, der ein Feld trägt, das diese Version nicht kennt (oder ein
// Checklisten-Punkt mit unbekanntem Feld), stammt aus einer neueren Version — sanitizeEntry würde das Feld still verwerfen, und im Abgleich gewönne bei
// gleichem updated die gekürzte Fassung (ein zusätzlicher Schlüssel macht canon() kleiner, winner nimmt den größeren). Darum 'newer' statt Kürzen. Rückwärtsverträglich: v0.1 schrieb 12, v1.1–1.13
// 13 Felder, alles Teilmengen; Punkte seit v0.1 nur {text, done} (geprüft über alle Tags). Neue Felder kommen hier UND in sanitizeEntry dazu.
const ENTRY_KEYS=Object.freeze(['id','type','cat','title','body','items','sk','fav','pinned','md','hide','created','updated','deleted']), ITEM_KEYS=Object.freeze(['text','done']);
const newerKeys=e=>!!e&&typeof e==='object'&&!Array.isArray(e)&&typeof e.id==='string'&&ID_RE.test(e.id.toLowerCase())&&(Object.keys(e).some(k=>!ENTRY_KEYS.includes(k))
  ||(Array.isArray(e.items)&&e.items.some(x=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).some(k=>!ITEM_KEYS.includes(k)))));
function sanitizeEntries(list, now){ if(!Array.isArray(list)) return []; if(list.length>MAX_ENTRIES*4) throw new Error('toomany'); const out=[]; for(const e of list){ if(newerType(e)||newerKeys(e)) throw new Error('newer'); const s=sanitizeEntry(e,now); if(s) out.push(s); else if(badSketch(e)) throw new Error('sketch'); } const d=purgeTombstones(wipeTrash(dedupeEntries(out), now), now); if(liveCount(d)>MAX_ENTRIES) throw new Error('toomany'); return d; }
function sanitizeSettings(s){ const o={}; for(const k in SETTINGS_DEFAULT){ const v=s&&typeof s==='object'?Number(s[k]):NaN; o[k]=SETTINGS_ALLOWED[k].includes(v)?v:SETTINGS_DEFAULT[k]; } return o; }
// Inhalt nach gelungenem Entschlüsseln: ein Objekt mit Liste `entries`, sonst 'body' — Schlüssel richtig, Inhalt passt nicht (v1.16, Querfund Sachwert-Tresor
// run-12 a-H1). Vorher öffnete eine Datei mit `entries` als Objekt oder ohne Liste leer, und die nächste Änderung überschrieb sie. Alle Pforten (Passphrase,
// Fingerabdruck, PIN) und der Abgleich mit einem Backup zählen 'body' als Inhaltsfehler (contentErr): kein Fehlversuch, nichts wird geschrieben.
function sanitizeVault(v, now){
  if(!v||typeof v!=='object'||Array.isArray(v)||!Array.isArray(v.entries)) throw new Error('body');
  const meta=v.meta&&typeof v.meta==='object'?v.meta:{};
  return {version:VAULT_VERSION, entries:sanitizeEntries(v.entries, now), settings:sanitizeSettings(v.settings),
          totp:normalizeTotp(v.totp),                                   // Aegis-Hürde beim Entsperren (optional; nie aus Fremddateien übernommen)
          meta:{lastBackup:isoOrNull(meta.lastBackup), lastBackupCount:Number.isInteger(meta.lastBackupCount)?meta.lastBackupCount:0}};
}
// Merge (kommutativ, assoziativ, idempotent) — Ergebnis + Zähler. incoming ist bereits sanitisiert.
function mergeEntries(local, incoming){
  const map=new Map(); for(const e of local){ const c=map.get(e.id); map.set(e.id, c?winner(c,e):e); }   // local defensiv deduplizieren (Kommutativität)
  let added=0, updated=0, deleted=0, wiped=0;
  for(const inc of dedupeEntries(incoming)){
    const loc=map.get(inc.id);
    if(!loc){ map.set(inc.id,inc); if(!inc.deleted) added++; continue; }
    const w=winner(loc,inc); if(w===loc) continue;
    // Jede Ersetzung wird gezählt (Audit run-5 #4): gelöscht→gelöscht fiel bisher durch beide Zweige, und eine
    // Wiederauferstehung galt als „aktualisiert“, obwohl der Eintrag für den Nutzer NEU in der Liste steht.
    map.set(inc.id,inc);
    if(inc.deleted&&!loc.deleted) deleted++;
    else if(!inc.deleted) (loc.deleted?added++:updated++);
    else wiped++;
  }
  return {entries:[...map.values()], added, updated, deleted, wiped, tombstonesIn:incoming.reduce((n,e)=>n+(e.deleted?1:0),0)};
}
// Nur GEWIPTE Löschmarken zählen gegen MAX_TOMBSTONES — ein Papierkorb-Eintrag mit Inhalt wird hier nie
// entfernt (Audit run-5 #2: der Anzahl-Zweig verwarf ihn samt Inhalt, die Invariante oben deckte nur den Alters-Zweig).
// wipeTrash hat inhaltsvolle Einträge bereits auf MAX_TRASH gekappt, sie brauchen die Marken-Quote nicht.
function purgeTombstones(entries, now){ now=now||Date.now(); const kept=entries.filter(e=>!e.deleted || now-ts(e.deleted) < TOMBSTONE_DAYS*86400000);
  const tombs=kept.filter(e=>e.deleted&&isWiped(e)); if(tombs.length<=MAX_TOMBSTONES) return kept;
  tombs.sort((a,b)=>ts(b.deleted)-ts(a.deleted)); const keep=new Set(tombs.slice(0,MAX_TOMBSTONES).map(e=>e.id)); return kept.filter(e=>!e.deleted||!isWiped(e)||keep.has(e.id)); }
// Eingehende Einträge einer FREMDEN Datei zurechtschneiden, bevor sie in den Merge gehen (Audit run-5 #1/#2).
// Drei Regeln, jede gegen einen belegten Angriff:
//   1. Papierkorb-INHALT ist gerätelokal — eine Löschung reist als Marke, der Inhalt nie. Sonst belegen 200
//      fremde Einträge (deren `deleted` die Klemmung auf now+2min zu den jüngsten macht) alle MAX_TRASH-Plätze
//      und verdrängen den gesamten eigenen Papierkorb.
//   2. Eine eingehende Marke verdrängt keinen eigenen Papierkorb-Eintrag, der dieselbe Löschung mit Inhalt
//      festhält — sonst zerstörte schon der Rückweg vom eigenen Zweitgerät den eigenen Papierkorb.
//   3. Marken zu IDs, die der Tresor nie gesehen hat, füllen nur den Rest des Marken-Deckels — sonst verdrängen
//      2000 fremde Marken die eigenen, und ohne Marke holt das nächste eigene Backup Gelöschtes wieder lebend zurück.
function shapeIncoming(local, incoming){
  const mineTrash=new Map(), known=new Set(); let ownTombs=0;
  for(const e of local){ known.add(e.id); if(e.deleted){ if(isWiped(e)) ownTombs++; else mineTrash.set(e.id,e); } }
  let budget=Math.max(0, MAX_TOMBSTONES-ownTombs);
  const out=[];
  for(const e of incoming){
    if(!e.deleted){ out.push(e); continue; }                   // lebende Einträge unverändert
    const loc=mineTrash.get(e.id);
    if(loc&&ts(e.updated)<=ts(loc.updated)) continue;          // Regel 2
    if(!known.has(e.id)){ if(budget<=0) continue; budget--; }  // Regel 3
    out.push(isWiped(e)?e:tombFrom(e));                        // Regel 1
  }
  return out;
}
// Löschmarken-Gestalt zu einem Eintrag: inhaltsleer, Zeitstempel unverändert. Basis von tombstone(), isWiped() und wipeTrash().
// MUSS dieselbe Feldmenge liefern wie sanitizeEntry() (14 Felder) — Test „tombFrom() ist sanitizer-stabil“.
function tombFrom(e){ return {id:e.id, type:'text', cat:'', title:'', body:'', items:[], sk:SK_NONE, fav:false, pinned:false, md:false, hide:false, created:e.created, updated:e.updated, deleted:e.deleted}; }
// Sofortige, endgültige Löschmarke: Inhalt weg UND updated=jetzt — schlägt damit jeden älteren Stand auf anderen Geräten.
function tombstone(e, nowIso){ return tombFrom({id:e.id, created:e.created, updated:nowIso, deleted:nowIso}); }
// Gelöscht UND inhaltsleer. Stützt sich darauf, dass tombFrom() sanitizer-stabil ist.
// Schnellweg vor dem canon-Vergleich (läuft bei jedem renderList über den Papierkorb): mit Inhalt oder anderem Typ ist der Vergleich ohnehin falsch.
function isWiped(e){ if(!e.deleted||e.type!=='text'||e.title||e.body||e.cat||(e.items&&e.items.length)||(e.sk&&e.sk.length)) return false; return canon(e)===canon(tombFrom(e)); }
// Papierkorb räumen: abgelaufene und überzählige Einträge auf die Löschmarke zurückschneiden — OHNE updated anzuheben.
// Sonst gälte der Wipe als Änderung (gewänne überall, und renderBackupHint() mahnte ohne Nutzeraktion).
// Der Merge braucht das nicht: winner() bevorzugt bei Gleichstand ohnehin die gewipte Gestalt.
// Rein und nicht-mutierend — die Aufrufer rollen über eine flache Array-Kopie zurück.
function wipeTrash(entries, now){ now=now||Date.now();
  const trash=entries.filter(e=>e.deleted&&!isWiped(e)); if(!trash.length) return entries;
  trash.sort((a,b)=>ts(b.deleted)-ts(a.deleted));                                     // jüngste Löschung zuerst — die ältesten weichen
  const wipe=new Set(trash.filter((e,i)=>i>=MAX_TRASH||now-ts(e.deleted)>=TRASH_DAYS*86400000).map(e=>e.id));
  return wipe.size?entries.map(e=>wipe.has(e.id)?tombFrom(e):e):entries; }

/* ---------- TOTP (RFC 6238; SHA1/256/512, 6–8 Stellen, Periode) — Aegis-Hürde beim Entsperren ---------- */
async function totpCode(t, forTime){
  const counter=Math.floor((forTime==null?Date.now():forTime)/1000/t.period);
  const hash={SHA1:'SHA-1',SHA256:'SHA-256',SHA512:'SHA-512'}[t.algorithm];
  const k=await crypto.subtle.importKey('raw', base32Decode(t.secret), {name:'HMAC',hash}, false, ['sign']);
  const msg=new Uint8Array(8), dv=new DataView(msg.buffer); dv.setUint32(0,Math.floor(counter/4294967296)); dv.setUint32(4,counter>>>0);
  const sig=new Uint8Array(await crypto.subtle.sign('HMAC',k,msg));
  const off=sig[sig.length-1]&0xf;
  const bin=((sig[off]&0x7f)<<24)|(sig[off+1]<<16)|(sig[off+2]<<8)|sig[off+3];
  return String(bin%Math.pow(10,t.digits)).padStart(t.digits,'0');
}
function totpRemaining(t, forTime){ const s=Math.floor((forTime==null?Date.now():forTime)/1000); return t.period-(s%t.period); }

/* ---------- Passphrase: Würfelwörter-Vorschlag (Setup) + Stärke-Schätzung ----------
   Der Zeichen-Generator von Alien Pass entfällt (keine Passwörter als Einträge); geblieben ist, was die Tresor-Passphrase schützt. */
function genWords(n, sep, cap, num){
  const W=globalThis.EFF_WORDS; if(!Array.isArray(W)||W.length!==7776) return {pw:'', bits:0};
  n=Math.min(10,Math.max(4,n|0)); const words=[];
  for(let i=0;i<n;i++){ let w=W[randInt(7776)]; if(cap) w=w[0].toUpperCase()+w.slice(1); words.push(w); }
  let bits=n*Math.log2(7776);
  if(num){ const pos=randInt(n); words[pos]+=String(randInt(10)); bits+=Math.log2(10*n); }
  return {pw:words.join(sep==null?'-':sep), bits:Math.round(bits)};
}
/* Stärke-Schätzung (Alien Pass v1.6): Länge allein lügt — „Sommer2024Sommer“ hieß vorher „stark“. Muster werden als Spannen gefunden und auf
   wenige effektive Zeichen verbilligt (Wiederholung/Folge/Tastatur/Jahr → 1, häufiges Wort → 2), gierig nach Ersparnis, ohne Überlappung.
   Bewusst klein, ohne Wörterbuch-Bibliothek (zxcvbn ~800 KB): eine Schätzung, kein Knack-Test. weak = Muster gefunden UND effektiv < 12.
   Analysiert werden die ersten 64 Zeichen (Rest zählt voll). */
const PASS_ROWS=['1234567890','qwertzuiop','qwertyuiop','asdfghjkl','yxcvbnm','zxcvbnm'];
const PASS_COMMON=['passwort','password','kennwort','geheim','secret','hallo','hello','welcome','willkommen','login','admin','benutzer',
  'schatz','liebe','ichliebedich','iloveyou','love','baby','mausi','hasi','engel','angel','sonne','sommer','winter','herbst','fruehling','frühling',
  'summer','monkey','dragon','master','shadow','sunshine','princess','football','fussball','fußball','baseball','soccer','letmein','trustno',
  'deutschland','germany','berlin','hamburg','muenchen','münchen','bayern','schalke','borussia','bitcoin','satoshi','freiheit','freedom',
  'google','facebook','amazon','apple','samsung','computer','internet','starwars','pokemon','superman','batman','killer','hunter',
  'michael','thomas','andreas','stefan','daniel','martin','sabine','nicole','katze','hund','gott','jesus','test'];
const PASS_LEET={'0':'o','1':'i','3':'e','4':'a','5':'s','7':'t','@':'a','$':'s'};
function passCheck(p){
  p=String(p||''); const len=p.length, full=p.toLowerCase(), s=full.slice(0,64), n=s.replace(/[013457@$]/g,c=>PASS_LEET[c]), spans=[];
  const o=full.length===len?p.slice(0,64):s;   // Wiederholung/Folge mit Groß-/Kleinschreibung: „qQq“, „hGFe“ sind im Zufallspasswort kein Muster
  const add=(a,b,cost,why)=>{ if(b-a>cost) spans.push({a,b,save:b-a-cost,why}); };
  for(let i=0;i<o.length;){ let j=i+1; while(j<o.length&&o[j]===o[i]) j++; if(j-i>=3) add(i,j,1,'repeat'); i=j; }          // aaaa
  for(let L=3;L<=o.length>>1;L++) for(let i=0;i+2*L<=o.length;i++){ const b=o.substr(i,L); let k=i+L;              // SommerSommer: erste Kopie bleibt
    while(o.substr(k,L)===b) k+=L; if(k>i+L){ add(i+L,k,1,'repeat'); i=k-1; } }
  for(let i=0;i<o.length-1;){ const d=o.charCodeAt(i+1)-o.charCodeAt(i); let j=i+1;                                     // abcd, 4321
    if((d===1||d===-1)&&/[a-zA-Z0-9]/.test(o[i])){ while(j<o.length&&/[a-zA-Z0-9]/.test(o[j])&&o.charCodeAt(j)-o.charCodeAt(j-1)===d) j++; if(j-i>=4) add(i,j,1,'seq'); }
    i=Math.max(i+1,j-1); }
  for(const row of PASS_ROWS) for(const r of [row,row.split('').reverse().join('')])                                 // qwertz, lkjhgfdsa
    for(let i=0;i<s.length;){ const at=r.indexOf(s[i]); let j=i; if(at>=0) while(j<s.length&&r[at+j-i]===s[j]) j++; if(j-i>=4){ add(i,j,1,'keyboard'); i=j; } else i++; }
  for(const m of s.matchAll(/(?:19|20)\d\d/g)) add(m.index,m.index+4,1,'year');
  for(const w of PASS_COMMON) for(let i=n.indexOf(w);i>=0;i=n.indexOf(w,i+1)) add(i,i+w.length,2,'common');           // auch p4ssw0rt
  spans.sort((x,y)=>y.save-x.save); const used=new Uint8Array(s.length), why=[]; let eff=full.length;
  for(const sp of spans){ let free=true; for(let i=sp.a;i<sp.b;i++) if(used[i]){ free=false; break; } if(!free) continue;
    used.fill(1,sp.a,sp.b); eff-=sp.save; if(!why.includes(sp.why)) why.push(sp.why); }
  if(/^\d+$/.test(p)){ eff=Math.min(eff,Math.floor(len*0.56)); why.push('digits'); }                                  // log2(10)/log2(62)
  const uniq=new Set(full).size; if(len>=8&&uniq<5){ eff=Math.min(eff,uniq*2); if(!why.includes('variety')) why.push('variety'); }
  const words=p.trim().split(/[\s\-_.,;]+/).filter(w=>w.length>=3).length;
  // weak braucht echte Ersparnis (≥ 4): ein einzelnes „qqq“/„1927“/„sdfg“ in einem 12-Zeichen-Zufallspasswort ist kein Muster (Review v1.6)
  const weak=why.length>0&&eff<12&&len-eff>=4, e=weak?eff:Math.max(eff,12);
  const level=(len<12||weak)?0:(e>=24||(e>=18&&words>=4))?3:(e>=16||(words>=3&&e>=14))?2:1;   // Wörter-Bonus nur, wenn die Wörter selbst nicht billig waren
  return {level, weak, why, eff};
}
function passStrength(p){ return passCheck(p).level; }

/* ---------- Markdown-Ansicht: kleine eigene Untermenge, hier nur die ZERLEGUNG (rein) — das Rendern macht die App per createElement ----------
   Blöcke: Überschrift (# bis ###), Absatz (Zeilenumbrüche bleiben), Liste (-, *, +, 1.), Kästchen (- [ ] / - [x]), Code (``` … ``` oder
   vier Leerzeichen/Tab), Trennlinie (---, ***, ___). Inline: **fett**, *kursiv* / _kursiv_, `code`. Keine Links (URLs bleiben Text),
   kein HTML, kein Fremd-Renderer — was nicht passt, bleibt Text. Entscheidung Nutzer 24.09.2026. */
function mdInline(s){ const out=[], re=/(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\s][^*\n]*\*)|(\b_[^_\s][^_\n]*_\b)/g; let last=0, m;
  while((m=re.exec(s))){ if(m.index>last) out.push({t:'text',s:s.slice(last,m.index)});
    if(m[1]) out.push({t:'code',s:m[1].slice(1,-1)}); else if(m[2]) out.push({t:'b',s:m[2].slice(2,-2)}); else out.push({t:'i',s:m[0].slice(1,-1)});
    last=m.index+m[0].length; }
  if(last<s.length) out.push({t:'text',s:s.slice(last)}); return out; }
function mdParse(text){
  const lines=String(text||'').replace(/\r\n?/g,'\n').split('\n'), out=[]; let i=0, para=[], list=null, m;
  const flushP=()=>{ if(para.length){ out.push({type:'p',inline:mdInline(para.join('\n'))}); para=[]; } };
  const flushL=()=>{ if(list){ out.push(list); list=null; } };
  while(i<lines.length){ const l=lines[i];
    if(/^\s{0,3}```/.test(l)){ flushP(); flushL(); const buf=[]; i++; while(i<lines.length&&!/^\s{0,3}```/.test(lines[i])) buf.push(lines[i++]); i++; out.push({type:'code',text:buf.join('\n')}); continue; }
    if(/^\s{0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/.test(l)){ flushP(); flushL(); out.push({type:'hr'}); i++; continue; }
    // Überschrift: lineare Erkennung, schließende # per Schleife — die frühere Regex mit lazy Gruppe vor zwei \s* war kubisch (Audit run-1 #5)
    // Überschrift und Liste: [\s\S]* statt .* — ein \u2028/\u2029 am Zeilenende ließ $ scheitern, [ \t]+ bzw. \s+ verfolgte quadratisch zurück (Release-Audit v1.9 B-4)
    if((m=/^\s{0,3}(#{1,3})[ \t]+([\s\S]*)$/.exec(l))){ let t=m[2].trimEnd(); let k=t.length; while(k>0&&t[k-1]==='#') k--; if(k<t.length&&(k===0||/\s/.test(t[k-1]))) t=t.slice(0,k).trimEnd();
      flushP(); flushL(); out.push({type:'h',level:m[1].length,inline:mdInline(t)}); i++; continue; }
    if((m=/^\s{0,3}(?:([-*+])|(\d{1,9})[.)])\s+(?:\[([ xX])\]\s+)?([\s\S]*)$/.exec(l))){ flushP(); const ordered=!!m[2];
      if(!list||list.ordered!==ordered){ flushL(); list={type:'list',ordered,items:[]}; }
      list.items.push({inline:mdInline(m[4]), check:m[3]===undefined?null:m[3]!==' '}); i++; continue; }
    if(/^(?: {4}|\t)/.test(l)){ flushP(); flushL(); const buf=[]; while(i<lines.length&&/^(?: {4}|\t)/.test(lines[i])) buf.push(lines[i++].replace(/^(?: {4}|\t)/,'')); out.push({type:'code',text:buf.join('\n')}); continue; }
    if(!l.trim()){ flushP(); flushL(); i++; continue; }
    flushL(); para.push(l); i++; }
  flushP(); flushL(); return out;
}
// Klartext einer Notiz fürs Kopieren (SecureClip): Titel, dann Text bzw. Checkliste als „- [x] …“-Zeilen
function noteText(e){ if(e.type==='sketch') return e.title||'';   // Skizze: nur der Titel (Kopieren/Als Datei sind dort ausgeblendet)
  const first=e.type==='text'?(String(e.body||'').split('\n').map(l=>line(l,CAPS.title)).find(Boolean)||''):''; const head=e.title&&e.title!==first?e.title+'\n\n':''; if(e.type==='list') return head+(e.items||[]).map(x=>'- ['+(x.done?'x':' ')+'] '+x.text).join('\n'); return head+(e.body||''); }
// Checkliste ↔ Text: Zeilen werden Einträge (Kästchen-Marker verstanden), Einträge werden „- [x] …“-Zeilen
// [\s\S]* statt .*: „.“ passt nicht auf \r, \u2028, \u2029 — dann lief $ ins Leere und \s* verfolgte quadratisch zurück (40 000 Leerzeichen 0,5 s,
// eine Million Minuten; v1.9 beim Einfügen gefunden, steckte seit v0.1 in linesToItems). So passt das Muster immer im ersten Anlauf.
function lineToItem(l){ const m=/^\s*(?:[-*+]\s+)?(?:\[([ xX])\]\s*)?([\s\S]*)$/.exec(l); return {text:m?m[2]:l, done:!!(m&&m[1]&&m[1]!==' ')}; }
function linesToItems(body){ return sanitizeItems(String(body||'').split(/\r?\n/).map(lineToItem)); }
/* Checklisten-Punkt im Editor (v1.9, Entscheidung Nutzer 09.10.2026): Mehrzeiliges an der Einfügestelle wird zu mehreren Punkten. head/tail = Text des
   Punkts vor/hinter der Einfügestelle, text = das Eingefügte, room = wie viele NEUE Punkte noch passen (ITEMS_MAX − vorhandene), cap = CAPS.item.
   curDone = Haken des Punkts. first = neuer Text des Punkts (head + erste Zeile; an vorhandenen Text roh angehängt wie beim normalen Einfügen, vor leerem
   head mit Marker wie linesToItems), firstDone = Haken aus deren Marker, wenn der Punkt danach nur Eingefügtes trägt (null = Haken bleibt), rows = neue
   Punkte darunter (Leerzeilen fallen weg, „- [ ]“/„- [x]“ verstanden), tail hängt am letzten Punkt und nimmt curDone mit (der Haken folgt dem schon
   vorhandenen Text, wie beim Teilen mit Enter; Release-Audit v1.9 B-2/B-3), caret = Cursor darin vor tail, cut = Zeilen passten nicht mehr. Gekürzt wird
   nur Eingefügtes, nie mitten in einem Surrogat-Paar — head und tail (schon Getipptes) gehen nie verloren. */
function splitItemPaste(head, text, tail, room, cap, curDone){
  head=String(head==null?'':head); tail=String(tail==null?'':tail); room=Math.max(0,Math.floor(+room)||0); cap=Math.max(2,Math.floor(+cap)||CAPS.item);   // ≥ 2: sonst kürzte die Surrogat-Regel einen Punkt auf leer
  // Zeilen einzeln lesen und nur so viele, wie Platz ist: linear und ohne alle Zeilen anzulegen (Release-Audit v1.9 C-1 — shift() in einer Schleife war bei
  // 1 MB Leerzeilen quadratisch, 20–50 s Stillstand). „Sichtbar“ heißt wie nach dem Speichern (line(): Steuer- und Nullbreiten-Zeichen fallen weg, C-6).
  const T=String(text==null?'':text), NL=/\r\n|\r|\n/g; let pos=0;
  const next=()=>{ if(pos>T.length) return null; NL.lastIndex=pos; const m=NL.exec(T), l=T.slice(pos,m?m.index:T.length); pos=m?NL.lastIndex:T.length+1; return l; };
  const vis=x=>!!line(x,cap), lead=vis(head), keep=vis(tail);
  let l0=next(); if(!lead) for(let n; !vis(lineToItem(l0).text)&&(n=next())!==null;) l0=n;   // vor leerem Punkt: führende Leerzeilen weg, die erste echte Zeile kommt in den Punkt
  const f=lead?{text:l0,done:false}:lineToItem(l0);
  const fit=(x,n)=>{ n=Math.max(0,n); if(n>0&&n<x.length&&/[\uD800-\uDBFF]/.test(x[n-1])) n--; return x.slice(0,n); };
  const more=[]; let cut=false;
  for(let l; (l=next())!==null;){ const x=lineToItem(l), t=x.text.trim(); if(!vis(t)) continue; if(more.length>=room){ cut=true; break; } more.push({text:t,done:x.done}); }
  const firstDone=!lead&&vis(f.text)&&(more.length||!keep)?f.done:null;
  if(!more.length){ const mid=fit(f.text,cap-head.length-tail.length); return {first:head+mid+tail,firstDone,rows:[],caret:head.length+mid.length,cut}; }
  const rows=more.map(x=>({text:fit(x.text,cap),done:x.done})), last=rows[rows.length-1]; last.text=fit(last.text,cap-tail.length); const caret=last.text.length; last.text+=tail;
  if(keep&&typeof curDone==='boolean') last.done=curDone;
  return {first:head+fit(f.text,cap-head.length),firstDone,rows,caret,cut}; }
function itemsToBody(items){ return (items||[]).map(x=>'- ['+(x.done?'x':' ')+'] '+x.text).join('\n'); }
/* ---------- Standard-Notes-Import (v1.1, rein): entschlüsseltes Backup {version:'004', items:[…]} → fertige Einträge + Statistik ----------
   Format belegt aus standardnotes/app (Commit 000d2d7b, 22.09.2026) und Lexical v0.49.0 — Belege und Regeln in SN-FORMAT.md.
   Nur Notizen (content_type 'Note') und Tags (Kategorie) werden gelesen. Authenticator-Notizen (2FA-Geheimnisse) und Tabellen werden
   am Typ erkannt und NIE übernommen; ihr Text landet nirgends. Alles andere (Dateien, Komponenten, Schlüssel …) wird gezählt und übersprungen.
   IDs sind deterministisch aus der UUID (snId), damit ein zweiter Import dieselben Notizen trifft und der Merge entscheidet. */
const SN_DOMAIN='org.standardnotes.sn';
const SN_TYPES=['plain-text','markdown','code','rich-text','super','task','authentication','spreadsheet'];
const SN_EDITORS={'com.standardnotes.plain-text':'plain-text','com.standardnotes.super-editor':'super','org.standardnotes.token-vault':'authentication',
  'org.standardnotes.standard-sheets':'spreadsheet','org.standardnotes.code-editor':'code','org.standardnotes.plus-editor':'rich-text','org.standardnotes.bold-editor':'rich-text',
  'org.standardnotes.advanced-markdown-editor':'markdown','org.standardnotes.simple-markdown-editor':'markdown','org.standardnotes.markdown-visual-editor':'markdown',
  'org.standardnotes.minimal-markdown-editor':'markdown','org.standardnotes.fancy-markdown-editor':'markdown','org.standardnotes.simple-task-editor':'task'};
// 16 Hex aus der UUID: hintere Hälfte (Versions-/Varianten-Nibbles liegen vorn); sonst zwei FNV-1a-Hashes des Strings
function snId(uuid){ const s=String(uuid||'').toLowerCase().replace(/-/g,''); if(/^[0-9a-f]{32}$/.test(s)) return s.slice(16);
  let h1=0x811c9dc5, h2=0x050c5d1f; for(let i=0;i<s.length;i++){ const c=s.charCodeAt(i); h1=Math.imul(h1^c,0x01000193)>>>0; h2=Math.imul(h2^c,0x01000193)>>>0; }
  return h1.toString(16).padStart(8,'0')+h2.toString(16).padStart(8,'0'); }
function snDate(v, fb){ if(typeof v!=='string'||!v) return fb; const t=Date.parse(v); return Number.isFinite(t)?new Date(t).toISOString():fb; }   // ISO oder „Thu Jan 01 2026 …“ (client_updated_at)
// HTML (Rich-Text-Editor) → Klartext ohne den HTML-Parser des Browsers (Build-Schranke gegen HTML-Senken): Blockenden werden Zeilenumbrüche, Tags fallen weg, Entities werden dekodiert. Linear.
const HTML_ENT={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
// Eingabe vorab auf 2 × CAPS.body deckeln: die Nachläufe unten (Regex) liefen sonst über den ungekürzten Rich-Text; sanitizeEntry kappt erst danach auf CAPS.body
// (Audit run-2, Hardening: /[ \t]+\n/ ist unter Node bei langen Leerzeichen-Läufen quadratisch, Chromium optimiert es weg — mit dem Deckel ist es überall konstant).
function htmlToText(html){ const s=String(html||'').slice(0,CAPS.body*2); let out='', i=0;
  for(;;){ const a=s.indexOf('<',i); if(a<0){ out+=s.slice(i); break; } const b=s.indexOf('>',a+1); if(b<0){ out+=s.slice(i); break; }   // jedes Zeichen höchstens zweimal angefasst
    out+=s.slice(i,a); const close=s[a+1]==='/'; const m=/^([a-z][a-z0-9]*)/i.exec(s.slice(a+(close?2:1),Math.min(b,a+16))); const n=m?m[1].toLowerCase():'';
    if(n==='br') out+='\n'; else if(close&&/^(?:p|div|h[1-6]|li|tr|blockquote|pre|section|article|header|footer|table|ul|ol)$/.test(n)) out+='\n';
    else if(!close&&n==='li') out+='- '; else if(close&&(n==='td'||n==='th')) out+=' | ';
    i=b+1; }
  out=out.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,6});/gi,(m,e)=>{ if(e[0]==='#'){ const cp=e[1]==='x'||e[1]==='X'?parseInt(e.slice(2),16):parseInt(e.slice(1),10);
    return Number.isFinite(cp)&&cp>0&&cp<0x110000&&!(cp>=0xd800&&cp<=0xdfff)?String.fromCodePoint(cp):m; } const k=e.toLowerCase(); return Object.prototype.hasOwnProperty.call(HTML_ENT,k)?HTML_ENT[k]:m; });
  return out.split('\n').map(l=>l.trimEnd()).join('\n').replace(/\n{3,}/g,'\n\n').trim(); }   // Zeilenenden linear kürzen: /[ \t]+\n/ war unter Node quadratisch (Audit run-2)
// Lexical-EditorState (Super-Editor) → unsere Markdown-Untermenge. st zählt, was nur vereinfacht ankommt (Tabellen als „| a | b |“-Zeilen,
// Bilder/Dateien/Einbettungen als Platzhalter). Unbekannte Knoten: Kinder weiterlesen, sonst ihren Text. Liefert null, wenn text kein Lexical-JSON ist.
function lexToMd(text, st){ let d; try{ d=JSON.parse(text); }catch(_){ return null; } if(!d||typeof d!=='object'||!d.root||typeof d.root!=='object') return null;
  const kids=n=>Array.isArray(n.children)?n.children.filter(c=>c&&typeof c==='object'):[];
  let depth=0; const deep=fn=>(...a)=>{ if(depth>64){ st.lost.deep=(st.lost.deep||0)+1; return ''; } depth++; try{ return fn(...a); }finally{ depth--; } };   // Tiefenwächter (Stack)
  const inline=deep(n=>{ const t=n.type;
    if(t==='text'||t==='code-highlight'||t==='hashtag'||t==='tab'){ let s=String(n.text||''); if(t==='text'&&s.trim()){ const f=n.format|0; if(f&16) s='`'+s.replace(/`/g,'')+'`'; else if(f&1) s='**'+s+'**'; else if(f&2) s='*'+s+'*'; } return s; }
    if(t==='linebreak') return '\n';
    if(t==='link'||t==='autolink'){ const s=kids(n).map(inline).join(''), u=typeof n.url==='string'?n.url:''; return s&&u&&s!==u?s+' ('+u+')':(s||u); }
    if(t==='unencrypted-image'||t==='inline-file'){ st.lost.images++; const name=typeof n.alt==='string'&&n.alt?n.alt:(typeof n.fileName==='string'?n.fileName:''); return '['+(t==='inline-file'?'Datei':'Bild')+(name?': '+name:'')+']'; }
    if(t==='snfile'){ st.lost.files++; return '[Datei]'; }
    if(t==='snbubble'){ st.lost.embeds++; return '[Verweis]'; }
    if(t==='youtube'){ st.lost.embeds++; return '[YouTube'+(typeof n.videoID==='string'?': '+n.videoID:'')+']'; }
    if(t==='tweet'){ st.lost.embeds++; return '[Tweet'+(typeof n.id==='string'?': '+n.id:'')+']'; }
    return kids(n).map(inline).join('')||(typeof n.text==='string'?n.text:''); });
  const codeText=n=>kids(n).map(c=>c.type==='linebreak'?'\n':c.type==='tab'?'\t':(typeof c.text==='string'?c.text:kids(c).length?codeText(c):'')).join('');
  const listLines=(n, lvl, out)=>{ if(depth>64) return; depth++; try{ const ordered=n.listType==='number', check=n.listType==='check'; let k=Number.isInteger(n.start)&&n.start>0?n.start:1;
    for(const it of kids(n)){ if(it.type!=='listitem'){ continue; }
      const sub=kids(it).filter(c=>c.type==='list'), own=kids(it).filter(c=>c.type!=='list');
      if(own.length){ const mark=ordered?(k++)+'. ':'- '; const box=check?'['+(it.checked===true?'x':' ')+'] ':''; out.push('  '.repeat(Math.min(lvl,1))+mark+box+own.map(inline).join('').replace(/\n/g,' ').trim()); }
      for(const s of sub) listLines(s, lvl+1, out); } }finally{ depth--; } };
  const blocks=[];
  const block=deep(n=>{ const t=n.type;
    if(t==='root'){ kids(n).forEach(block); return; }
    if(t==='paragraph'){ const s=kids(n).map(inline).join('').trim(); if(s) blocks.push(s); return; }
    if(t==='heading'){ const lv=Math.min(3,Math.max(1,parseInt(String(n.tag||'h1').slice(1),10)||1)); blocks.push('#'.repeat(lv)+' '+kids(n).map(inline).join('').replace(/\n/g,' ').trim()); return; }
    if(t==='quote'){ blocks.push(kids(n).map(inline).join('').split('\n').map(l=>'> '+l).join('\n')); return; }
    if(t==='list'){ const out=[]; listLines(n,0,out); if(out.length) blocks.push(out.join('\n')); return; }
    if(t==='code'){ const lang=typeof n.language==='string'?n.language.replace(/[^\w+#.-]/g,''):''; blocks.push('```'+lang+'\n'+codeText(n).replace(/^(\s{0,3})```/gm,'$1` ` `')+'\n```'); return; }
    if(t==='horizontalrule'){ blocks.push('---'); return; }
    if(t==='table'){ st.lost.tables++; const rows=kids(n).filter(r=>r.type==='tablerow').map(r=>'| '+kids(r).filter(c=>c.type==='tablecell').map(c=>kids(c).map(inline).join(' ').replace(/\s+/g,' ').trim()).join(' | ')+' |'); if(rows.length) blocks.push(rows.join('\n')); return; }
    if(t==='collapsible-container'){ for(const c of kids(n)){ if(c.type==='collapsible-title'){ const s=kids(c).map(inline).join('').trim(); if(s) blocks.push('**'+s+'**'); } else if(c.type==='collapsible-content') kids(c).forEach(block); else block(c); } return; }
    if(t==='collapsible-title'||t==='collapsible-content'||t==='mark'||t==='overflow'||t==='listitem'||t==='tablerow'||t==='tablecell'){ const hasBlock=kids(n).some(c=>['paragraph','heading','list','code','quote','table'].includes(c.type)); if(hasBlock) kids(n).forEach(block); else { const s=kids(n).map(inline).join('').trim(); if(s) blocks.push(s); } return; }
    const s=inline(n).trim(); if(s) blocks.push(s); });   // Decorator auf Blockebene (Bild, Datei, Einbettung) und Unbekanntes
  block(d.root); return blocks.join('\n\n'); }
function snImport(raw, opt){ opt=opt||{}; const now=opt.now||Date.now(); const trashBudget=opt.trashBudget==null?MAX_TRASH:Math.max(0,opt.trashBudget|0);
  let d; try{ d=JSON.parse(String(raw)); }catch(_){ throw new Error('snjson'); }
  if(!d||typeof d!=='object'||Array.isArray(d)||!Array.isArray(d.items)) throw new Error('snformat');
  if(d.keyParams||d.auth_params) throw new Error('snencrypted');
  const st={notes:0,lists:0,trashed:0,trashOver:0,pinned:0,fav:0,archived:0,tags:0,skipped:{encrypted:0,auth:0,sheet:0,files:0,other:0,deleted:0,empty:0},capped:{body:0,items:0,item:0},lost:{tables:0,images:0,files:0,embeds:0}};
  const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  // Tags: der Tag verweist auf seine Notizen ({uuid, content_type:'Note'}), der Kind-Tag auf den Eltern-Tag (reference_type 'TagToParentTag'); Altform „a.b“ im Titel
  const tags=new Map(), noteTags=new Map();
  for(const it of d.items){ if(!isObj(it)||it.content_type!=='Tag'||!isObj(it.content)||typeof it.uuid!=='string') continue; const c=it.content; let parent=null;
    for(const r of (Array.isArray(c.references)?c.references:[])){ if(!isObj(r)||typeof r.uuid!=='string') continue;
      if(r.reference_type==='TagToParentTag'){ if(!parent) parent=r.uuid; } else if(r.content_type==='Note'){ const l=noteTags.get(r.uuid)||[]; l.push(it.uuid); noteTags.set(r.uuid,l); } }
    tags.set(it.uuid,{title:typeof c.title==='string'?c.title:'',parent}); st.tags++; }
  const tagPath=u=>{ const parts=[], seen=new Set(); while(u&&tags.has(u)&&!seen.has(u)&&parts.length<16){ seen.add(u); const t=tags.get(u); parts.unshift(...t.title.split('.').map(s=>line(s,CAPS.cat)).filter(Boolean)); u=t.parent; } return parts; };
  // Legacy-Zuordnung Editor→Notiz: ein SN|Component (Token Vault, Sheets) nennt seine Notizen in associatedItemIds (SN-FORMAT.md, Abschnitt Editoren) —
  // nur für authentication/spreadsheet ausgewertet, damit solche Notizen auch ohne noteType/editorIdentifier verworfen werden
  const compKind=new Map();
  for(const it of d.items){ if(!isObj(it)||it.content_type!=='SN|Component'||!isObj(it.content)) continue; const c=it.content;
    const id=typeof c.identifier==='string'?c.identifier:(isObj(c.package_info)&&typeof c.package_info.identifier==='string'?c.package_info.identifier:'');
    const k=Object.prototype.hasOwnProperty.call(SN_EDITORS,id)?SN_EDITORS[id]:null; if(k!=='authentication'&&k!=='spreadsheet') continue;
    if(Array.isArray(c.associatedItemIds)) for(const u of c.associatedItemIds) if(typeof u==='string') compKind.set(u,k); }
  const catFor=(uuid, refs)=>{ const l=(noteTags.get(uuid)||[]).slice(); for(const r of refs){ if(isObj(r)&&r.content_type==='Tag'&&typeof r.uuid==='string'&&tags.has(r.uuid)&&!l.includes(r.uuid)) l.push(r.uuid); }
    if(!l.length) return ''; const parts=tagPath(l[0]); if(!parts.length) return ''; const full=parts.join('/'); return full.length<=CAPS.cat?full:parts[parts.length-1]; };   // erster Tag, Pfad „Eltern/Kind“; zu lang → nur das Blatt
  const entries=[], trashed=[], nowIso=new Date(now).toISOString();
  for(const it of d.items){
    if(!isObj(it)){ st.skipped.other++; continue; }
    if(it.deleted===true||it.content==null){ st.skipped.deleted++; continue; }
    if(typeof it.content==='string'){ st.skipped.encrypted++; continue; }
    if(it.content_type==='Tag') continue;
    if(it.content_type!=='Note'||!isObj(it.content)){ if(it.content_type==='SN|File') st.skipped.files++; else st.skipped.other++; continue; }
    const c=it.content, app=isObj(c.appData)&&isObj(c.appData[SN_DOMAIN])?c.appData[SN_DOMAIN]:{};
    const edKind=Object.prototype.hasOwnProperty.call(SN_EDITORS,c.editorIdentifier)?SN_EDITORS[c.editorIdentifier]:null;
    let kind=SN_TYPES.includes(c.noteType)?c.noteType:(edKind||'plain-text');
    // Geheimnisse nie anfassen, egal welcher Hinweis darauf zeigt: noteType ODER editorIdentifier ODER die Legacy-Zuordnung über SN|Component.associatedItemIds
    // (alte Konten ohne noteType/editorIdentifier — sonst landete das TOTP-JSON als Klartext-Notiz, Audit run-2 Hardening). Gleiches für Spreadsheets.
    if(edKind==='authentication'||edKind==='spreadsheet') kind=edKind; else if(compKind.has(it.uuid)) kind=compKind.get(it.uuid);
    if(kind==='authentication'){ st.skipped.auth++; continue; }   // 2FA-Geheimnisse: nie übernehmen, nie anfassen
    if(kind==='spreadsheet'){ st.skipped.sheet++; continue; }
    const text=(typeof c.text==='string'?c.text:'').replace(/\r\n?/g,'\n'); let title=line(c.title,CAPS.body).slice(0,CAPS.title);   // erst Unsichtbares entfernen, dann kürzen (Release-Audit v1.6 C-1)
    let type='text', body='', items=[], md=false;
    if(kind==='task'){ type='list'; const ls=text.split('\n').filter(l=>l.trim()); items=linesToItems(text); if(ls.length>ITEMS_MAX) st.capped.items++; if(ls.some(l=>l.length>CAPS.item+6)) st.capped.item++; }
    else if(kind==='rich-text') body=htmlToText(text);
    else if(kind==='super'){ const r=lexToMd(text, st); if(r===null) body=text; else { body=r; md=true; } }
    else { body=text; md=kind==='markdown'; }
    // wie der Editor: erste SICHTBARE Zeile wird Titel — erst Steuer-/Nullbreitenzeichen entfernen, dann auf CAPS.title kürzen (sonst verschluckte ein Vorlauf
    // aus 200 unsichtbaren Zeichen den Text dahinter). Ohne Titel ist eine Text-Notiz damit unsichtbar (Fuzz [19], 28.09.2026: Rich-Text aus BOM + DEL kam als leere Notiz an).
    if(!title&&type==='text') title=body.split('\n').map(l=>line(l,CAPS.body).slice(0,CAPS.title)).find(Boolean)||'';
    if(!title&&(type==='text'||!items.length)){ st.skipped.empty++; continue; }
    if(body.length>CAPS.body) st.capped.body++;                       // erst nach dem Leer-Guard zählen: eine übersprungene Notiz ist nicht „gekürzt“ (Release-Audit v1.6 C-4)
    const updated=snDate(app.client_updated_at, snDate(it.updated_at, nowIso)), created=snDate(it.created_at, updated);
    const e=sanitizeEntry({id:snId(it.uuid), type, cat:catFor(typeof it.uuid==='string'?it.uuid:'', Array.isArray(c.references)?c.references:[]), title, body, items,
      fav:c.starred===true, pinned:app.pinned===true||c.pinned===true, md, created, updated, deleted:c.trashed===true?nowIso:null}, now);   // Papierkorb: Frist läuft ab jetzt, sonst wipeTrash sofort
    if(!e){ st.skipped.other++; continue; }                        // pinned/archived: ItemContent.ts kennt beide auch direkt im content, nicht nur in appData (Faktencheck run-2)
    if(e.pinned) st.pinned++; if(e.fav) st.fav++; if(app.archived===true||c.archived===true) st.archived++;
    if(e.deleted) trashed.push(e); else { entries.push(e); if(type==='list') st.lists++; else st.notes++; }
  }
  trashed.sort((a,b)=>ts(b.updated)-ts(a.updated)); const keep=trashed.slice(0,trashBudget); st.trashed=keep.length; st.trashOver=trashed.length-keep.length;
  return {entries:entries.concat(keep), stats:st};
}
/* ---------- ZIP lesen (rein, nur Inhaltsverzeichnis + Datenlage; das Entpacken macht der Aufrufer mit DecompressionStream) ----------
   Für das Standard-Notes-Backup: die App lädt ein ZIP mit „Standard Notes Backup and Import File.txt“ plus einem Ordner Items/. Wir lesen
   genau EINEN Eintrag, deckeln seine Größe und fassen sonst nichts an. Kein ZIP64, keine Verschlüsselung, keine Mehrteiler (→ Fehlercodes). */
const ZIP_NAME_SN='Standard Notes Backup and Import File.txt', ZIP_MAX_ENTRIES=100000;
function zipEntries(u8){ if(!(u8 instanceof Uint8Array)) throw new Error('zipbad'); const dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength), n=u8.byteLength;
  let eocd=-1; for(let i=n-22;i>=0&&i>=n-22-65535;i--){ if(dv.getUint32(i,true)===0x06054b50){ eocd=i; break; } } if(eocd<0) throw new Error('zipbad');
  const count=dv.getUint16(eocd+10,true), cdSize=dv.getUint32(eocd+12,true), cdOff=dv.getUint32(eocd+16,true);
  if(dv.getUint16(eocd+4,true)!==0||dv.getUint16(eocd+6,true)!==0) throw new Error('zipmulti');   // mehrteiliges Archiv
  if(count===0xFFFF||cdOff===0xFFFFFFFF||cdSize===0xFFFFFFFF) throw new Error('zip64'); if(cdOff+cdSize>n||count>ZIP_MAX_ENTRIES) throw new Error('zipbad');
  const td=new TextDecoder('utf-8'), out=[]; let p=cdOff;
  for(let k=0;k<count;k++){ if(p+46>n||dv.getUint32(p,true)!==0x02014b50) throw new Error('zipbad');
    const flags=dv.getUint16(p+8,true), method=dv.getUint16(p+10,true), csize=dv.getUint32(p+20,true), usize=dv.getUint32(p+24,true);
    const nl=dv.getUint16(p+28,true), el=dv.getUint16(p+30,true), cl=dv.getUint16(p+32,true), lho=dv.getUint32(p+42,true);
    if(p+46+nl+el+cl>n) throw new Error('zipbad');
    out.push({name:td.decode(u8.subarray(p+46,p+46+nl)), method, csize, usize, lho, encrypted:!!(flags&1), zip64:csize===0xFFFFFFFF||usize===0xFFFFFFFF||lho===0xFFFFFFFF});
    p+=46+nl+el+cl; }
  return out; }
// Datenbereich eines Eintrags (über den lokalen Kopf, dessen Namens-/Extra-Längen abweichen dürfen). max = Deckel für die entpackte Größe.
function zipSlice(u8, e, max){ if(e.encrypted) throw new Error('zipenc'); if(e.zip64) throw new Error('zip64'); if(e.method!==0&&e.method!==8) throw new Error('zipmethod'); if(e.method===0&&e.csize>max) throw new Error('toolarge');   // gespeichert: die echte Größe ist csize, usize kann lügen (Audit run-2, Hardening)
  if(e.usize>max) throw new Error('toolarge'); const dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength), n=u8.byteLength;
  if(e.lho+30>n||dv.getUint32(e.lho,true)!==0x04034b50) throw new Error('zipbad'); const off=e.lho+30+dv.getUint16(e.lho+26,true)+dv.getUint16(e.lho+28,true);
  if(off+e.csize>n) throw new Error('zipbad'); return {data:u8.subarray(off,off+e.csize), deflated:e.method===8, usize:e.usize}; }
// Der Backup-Eintrag: genau ein Treffer auf den Dateinamen (auch in einem Unterordner), sonst 'zipnosn'
function zipFindSn(u8){ const hits=zipEntries(u8).filter(e=>(e.name===ZIP_NAME_SN||e.name.endsWith('/'+ZIP_NAME_SN))&&!/(^|\/)Items\//.test(e.name)); /* Items/ nie, auch nicht ein gleichnamiger Köder darin (Audit run-2, Hardening) */ if(!hits.length) throw new Error('zipnosn'); return hits[0]; }
// Kategorie umbenennen (v1.1 Punkt 4, rein): alle Einträge mit cat===from (lebend UND Papierkorb mit Inhalt, nie gewipte Marken) bekommen
// cat=to und updated=nowIso (⇒ die Umbenennung reist beim Sync). to='' heißt „ohne Kategorie“. Liefert ein NEUES Array (Persist-Regel) und die Anzahl.
function renameCatEntries(entries, from, to, nowIso){ if(from===to) return {entries, n:0}; let n=0;
  const out=entries.map(e=>{ if(e.cat!==from||isWiped(e)) return e; n++; return Object.assign({}, e, {cat:to, updated:nowIso}); }); return {entries:n?out:entries, n}; }
// Mehrfachauswahl (v1.1 Punkt 8, rein): patch = {deleted:true} (lebende → Papierkorb), {deleted:null} (Papierkorb mit Inhalt → lebend, Rückgängig),
// {cat:'…'} oder {fav:bool} (nur lebende). Nie gewipte Marken, updated=nowIso, NEUES Array (Persist-Regel). Liefert {entries, n}.
function bulkEdit(entries, ids, patch, nowIso){ const set=ids instanceof Set?ids:new Set(ids); let n=0;
  const out=entries.map(e=>{ if(!set.has(e.id)||isWiped(e)) return e;
    if(patch.deleted===true){ if(e.deleted) return e; n++; return Object.assign({}, e, {deleted:nowIso, updated:nowIso}); }
    if(patch.deleted===null){ if(!e.deleted) return e; n++; return Object.assign({}, e, {deleted:null, updated:nowIso}); }
    if(e.deleted) return e; const o=Object.assign({}, e, {updated:nowIso});
    if(Object.prototype.hasOwnProperty.call(patch,'cat')) o.cat=line(patch.cat,CAPS.cat); if(Object.prototype.hasOwnProperty.call(patch,'fav')) o.fav=patch.fav===true; n++; return o; });
  return {entries:n?out:entries, n}; }
/* === VAULT-FORMAT END === */

/* ============================================================
   App — Sperre, Persist, Liste, Editor, Checkliste, Papierkorb, Backup, Einstellungen.
   Aus Alien Pass v1.8 übernommen (boot/setup/unlock/lock, persist mit Nachprüfung, Auto-Lock, Zwischenablage,
   Papierkorb, Backup); neu sind der Editor mit Autosave, die Checkliste und die Markdown-Ansicht.
   Fingerabdruck (Schritt 4) und PIN/Desktop (Schritt 5) folgen; bioGen bleibt die Generation aller Pforten.
   ============================================================ */
const App = (function(){
  let DEK=null, KDF=null, WRAP=null, VAULT=null;      // Sitzungszustand — auf lock() alles null
  let editId=null, editing=false, formType='text', mdMode='edit', search='', catFilter=null, favFilter=false, openFilter=false;   // openFilter: nur Checklisten mit offenen Einträgen (v1.1 Punkt 5)
  let selMode=false, selIds=new Set(), shownIds=[];   // Mehrfachauswahl (v1.1 Punkt 8): nur im RAM, Sperre räumt ab; shownIds = zuletzt gezeigte Zeilen (für „Alle“)
  let flushSelAll=null;   // Desktop: meldet ein noch offenes Strg+A (keyup fehlt, weil per Maus ins andere Fenster gewechselt wurde) — Release-Audit v1.9 Runde 2 a2-5
  // Desktop: meldet die aktuelle Markierung sofort an die Hülle (gesetzt im Zwischenablage-Block, nur mit DESK) — für Strg+A in deskKey (a2-1, wie Alien Pass v1.21)
  let reportSel=null, selReset=null, selForget=null;
  let clipTimer=null, clipOwnedAt=0, clipCopied=false, clipGateSel=false, failCount=0, lockedUntil=0, pendingImport=null, kdfTouched=false;
  let pendingUnlock=null, pendingSecret=null, pendingOtpauth='';   // Aegis-Hürde: Schlüssel warten auf den Code / Einrichtung läuft
  let bioGen=0;             // Generation ALLER Pforten (Alien Pass v1.8): jede Sperre erhöht sie, laufende Pforten verwerfen ihr Ergebnis
  const DESK = window.AlienDesktop || null;   // Desktop-Hülle (Schritt 5), sonst null
  // Notizen-Speicher: Desktop = eigene Datei über die Hülle (synchron, wirft bei Lesefehlern), sonst localStorage.
  // Ein Lesefehler ist NIE „keine Notizen“ — sonst böte boot() „Einrichten“ an und überschriebe die echte Datei.
  // Android: eigenes VaultStore-Plugin (patch-hardening.mjs) — Datei files/alien-notes/notes.ainv, atomar (Temp + fsync + rename), OHNE die
  // localStorage-Quota der WebView (gemessen 24.09.2026: ~5 MB gespeicherte Datei = ~3,9 MB Notiztext). Browser: localStorage (Tests).
  const _CAP0=window.Capacitor||null;
  const NSTORE=(_CAP0&&_CAP0.isNativePlatform&&_CAP0.isNativePlatform()&&_CAP0.Plugins&&_CAP0.Plugins.VaultStore)?_CAP0.Plugins.VaultStore:null;
  let storedLen=0;   // Dateigröße beim letzten LESEN (Entsperren/Pforte/Export), NICHT beim Schreiben: die 4-KB-Toleranz in persist() darf nicht mitwandern,
                     // sonst treiben kleine Autosaves die Datei Schritt für Schritt über die Lesegrenze (Audit run-1b #1). Je Sitzung höchstens +4 KB über 20 MB.
  async function vaultGet(){ let r; if(DESK) r=DESK.store.read(); else if(NSTORE){ const x=await NSTORE.read(); r=(x&&typeof x.data==='string')?x.data:null; } else r=localStorage.getItem(LS_KEY); storedLen=r?r.length:0; return r; }
  async function vaultSet(s){ if(DESK){ DESK.store.write(s); } else if(NSTORE){ const r=await NSTORE.write({data:s}); if(!r||r.ok!==true) throw new Error('store'); } else localStorage.setItem(LS_KEY, s); }
  async function vaultDel(){ if(DESK){ DESK.store.del(); } else if(NSTORE){ await NSTORE.del(); } else localStorage.removeItem(LS_KEY); storedLen=0; }
  // Ein Stand aus dem Browser-Speicher (z.B. Web-Test in der Hülle) wird einmalig in die Datei übernommen, erst nach Gegenlesen gelöscht
  async function migrateStore(){ if(!DESK&&!NSTORE) return; let ls=null; try{ ls=localStorage.getItem(LS_KEY); }catch(_){} if(!ls) return;
    const cur=await vaultGet(); if(cur===null){ await vaultSet(ls); if((await vaultGet())!==ls) throw new Error('store'); } else if(cur!==ls) return;
    localStorage.removeItem(LS_KEY); }

  /* ===== KIT: Helfer ===== */
  const $ = id => document.getElementById(id);
  const show = id => $(id).classList.remove('hidden');
  const hide = id => $(id).classList.add('hidden');
  function screen(name){ ['setup','lock','totp','app'].forEach(s=>$('screen-'+s).classList.add('hidden')); $('screen-'+name).classList.remove('hidden'); }
  // Toast, optional mit einem Knopf (v1.1 Punkt 3: „Rückgängig“ nach dem Löschen): toast(msg,{action:{label,fn},ms}). Der Knopf trägt ohne Aktion
  // keinen Text (Tests lesen #toast per textContent). hideToast() räumt Text und Aktion — auch beim Sperren (clearRendered), damit kein Knopf
  // in eine gesperrte App hinein wirkt.
  let toastFn=null;
  function toast(msg, opt){ const t=$('toast'); if(!t) return; opt=opt||{}; $('toast-msg').textContent=msg; $('toast-msg').classList.toggle('sym-warn',!!opt.warn); const b=$('toast-btn'); toastFn=opt.action?opt.action.fn:null;
    b.textContent=opt.action?opt.action.label:''; b.classList.toggle('hidden',!opt.action); t.classList.remove('hidden'); clearTimeout(t._t); t._t=setTimeout(hideToast, opt.ms||2600); }
  function hideToast(){ const t=$('toast'); if(!t) return; clearTimeout(t._t); t.classList.add('hidden'); $('toast-msg').textContent=''; $('toast-msg').classList.remove('sym-warn'); $('toast-btn').textContent=''; $('toast-btn').classList.add('hidden'); toastFn=null; }
  // Meldung über einer offenen Rückfrage: der Tipp lässt sie verschwinden, darunter liegt oft OK — die Öffnungssperre zählt neu (run-14 h-1/h-2, Doppeltipp auf „Rückgängig“)
  function toastAction(){ const fn=toastFn; hideToast(); if(dlgResolve) dlgOpenedAt=performance.now(); if(typeof fn==='function'&&VAULT) fn(); }
  /* ---------- Rückfrage als eigener DOM-Dialog (v1.1) statt des System-Bestätigungsdialogs: der Android-Systemdialog erbt FLAG_SECURE nicht — ein Screenshot bei
     offener Löschnachfrage zeigte den Notiztitel (Gerätetest 25.09.2026). ask(msg,{ok,danger}) liefert ein Promise<boolean>; nur ein Dialog zur
     Zeit (eine zweite Frage gilt als abgelehnt); Escape/Hintergrund = Abbrechen; clearRendered() schließt ihn beim Sperren mit false, der wartende
     Aufrufer prüft danach VAULT/editing selbst nach. Text nur per textContent. ---------- */
  let dlgResolve=null, dlgPrev=null, dlgOpenedAt=0;
  // Öffnungssperre (v1.16, wie Alien Pass v1.25, Querfund Ausgaben-Tracker v2.0 run-2 Q1, Kit app-ui.js — NICHT rückbauen): ask() öffnet synchron im Klick, OK liegt
  // über Knöpfen wie „Endgültig löschen“ und „Notizen auf diesem Gerät löschen“ — ein echter Doppeltipp bestätigte die Rückfrage gleich mit. Echte Tipps/Klicks
  // (isTrusted) auf OK und den Hintergrund zählen erst DLG_ARM_MS nach dem Öffnen; „Abbrechen“, Escape und clearRendered sind nie gesperrt. evtTime: Zeitstempel
  // des Ereignisses (ein Tipp, der im Haupt-Thread wartete, zählt mit seiner echten Zeit), unplausible Werte → jetzt. Enter im Eingabefeld der Rückfrage
  // (#dlg-input, data-enter="dialogOk") ebenso (Alien Pass v1.25 R1); eine Tasten-WIEDERHOLUNG (gehaltene Taste, e.repeat) zählt nie als Bestätigung.
  const DLG_ARM_MS=400;
  const evtTime=e=>(e&&e.timeStamp>0&&e.timeStamp<=performance.now()+50)?e.timeStamp:performance.now();
  const dlgTooEarly=e=>!!(e&&e.isTrusted&&(e.repeat===true||evtTime(e)-dlgOpenedAt<DLG_ARM_MS));
  // opt.input={value,placeholder,max}: Dialog mit Eingabefeld (Ersatz für den System-Eingabedialog) — löst dann mit dem Text (über line(), max) oder null auf
  // input.cats (v1.9, wie Alien Pass v1.20): das Feld wird zur Kategorie-Kombi wie #f-cat — ▾ rechts (nur wenn es Kategorien gibt) und die Liste aller
  // Kategorien gleich beim Öffnen offen; dialogClose() leert sie per closeMenus() (Kategorienamen sind entschlüsselte Nutzerdaten). Nur „Kategorie…“ der
  // Mehrfachauswahl; „Kategorie umbenennen“ bleibt ein freies Feld für den neuen Namen (Entscheidung Nutzer 09.10.2026).
  let dlgInput=null;
  function ask(msg, opt){ opt=opt||{}; if(dlgResolve) return Promise.resolve(opt.input?null:false);
    return new Promise(res=>{ dlgResolve=res; dlgOpenedAt=performance.now(); dlgPrev=document.activeElement; $('dlg-msg').textContent=msg; dlgInput=opt.input||null;
      const inp=$('dlg-input'); inp.value=dlgInput?String(dlgInput.value||''):''; inp.placeholder=dlgInput&&dlgInput.placeholder?dlgInput.placeholder:''; inp.maxLength=dlgInput&&dlgInput.max?dlgInput.max:200; inp.classList.toggle('hidden',!dlgInput); $('dlg-combo').classList.toggle('hidden',!dlgInput);   // Rahmen mit: sonst +12 px Abstand in jeder Ja/Nein-Rückfrage (Review Pass v1.20 N-1)
      const catOn=!!(dlgInput&&dlgInput.cats&&cats().length); $('dlg-cat-btn').classList.toggle('hidden',!catOn);
      const b=$('dlg-ok'); b.textContent=tr(opt.ok||'dlg.ok'); b.classList.toggle('danger',!!opt.danger); show('dlg');
      if(dlgInput){ inp.focus(); inp.select(); if(catOn) renderCatMenu(true,'dlg-input'); } else $('dlg-cancel').focus(); }); }
  function dialogClose(v){ const r=dlgResolve; if(!r) return; dlgResolve=null; const inp=$('dlg-input'), wasInput=dlgInput, max=wasInput&&wasInput.max?wasInput.max:200; dlgInput=null;
    const text=wasInput&&v?line(inp.value,max):null; inp.value=''; inp.classList.add('hidden'); $('dlg-combo').classList.add('hidden'); $('dlg-cat-btn').classList.add('hidden'); closeMenus();   // Eingabe und Liste nie stehen lassen (Nutzerdaten)
    hide('dlg'); $('dlg-msg').textContent=''; $('dlg-ok').classList.remove('danger');
    const f=dlgPrev; dlgPrev=null; if(f&&document.contains(f)&&typeof f.focus==='function'){ try{ f.focus(); }catch(_){} } r(wasInput?text:!!v); }
  function dialogOk(_a,_b,e){ if(!dlgTooEarly(e)) dialogClose(true); }
  function dialogCancel(_a,_b,e){ if(!(e&&e.target&&e.target.id==='dlg'&&dlgTooEarly(e))) dialogClose(false); }   // nur der Hintergrund ist gesperrt, „Abbrechen“ nie
  function dialogOpen(){ return !!dlgResolve; }
  function dialogKey(ev){ if(!dlgResolve) return false;   // offener Dialog: Escape bricht ab, Tab pendelt im Dialog, alles andere bleibt im Dialog
    if(ev.key==='Escape'){ dialogCancel(); return true; }
    // gehaltene Enter-Taste: die Wiederholungen kämen auf einem Knopf als echter Klick OHNE repeat an (dlgTooEarly sähe sie nicht) — schon an der Taste schlucken (run-14 f-1)
    if(ev.repeat&&ev.key==='Enter') return true;
    // Rückgängig/Wiederholen bei offener Rückfrage schon an der Taste schlucken (v1.15, Querfund Alien Pass v1.23 A2 / Sachwert-Tresor c-4, verify-v115 U): der Schritt
    // eines ABLEGENS aus Seitentext (z. B. aus der Markdown-Ansicht ins Titelfeld) hat keine Start-Wurzel, Chromium schickt dafür kein beforeinput — Strg+Z leerte das
    // Feld hinter dem Dialog am eigenen Verlauf vorbei. Auch am Tastencode (Z 90, Y 89: andere Belegungen), auf allen Plattformen.
    if((ev.ctrlKey||ev.metaKey)&&!ev.altKey){ const k=(ev.key||'').toLowerCase(); if(k==='z'||k==='y'||ev.keyCode===90||ev.keyCode===89) return true; }
    if(ev.key==='Tab'){ const menu=$('dlg-cat-menu'), opts=menu.classList.contains('hidden')?[]:[...menu.children];   // Feld → ▾ → Kategorien → Abbrechen → OK
      const ring=[$('dlg-input'),$('dlg-cat-btn'),...opts,$('dlg-cancel'),$('dlg-ok')].filter(n=>!n.classList.contains('hidden')); const i=ring.indexOf(document.activeElement); ring[(i+(ev.shiftKey?-1:1)+ring.length)%ring.length].focus(); return true; }
    return false; }
  function err(id,msg){ const e=$(id); if(!e) return; if(!msg){ e.classList.add('hidden'); e.textContent=''; return; } e.textContent=msg; e.classList.remove('hidden'); }
  function el(tag, cls, text){ const n=document.createElement(tag); if(cls) n.className=cls; if(text!=null) n.textContent=text; return n; }
  const nowIso=()=>new Date().toISOString();
  const live=()=>VAULT?VAULT.entries.filter(e=>!e.deleted):[];
  const byId=id=>VAULT?VAULT.entries.find(e=>e.id===id&&!e.deleted):null;
  // Papierkorb: gelöscht, aber noch mit Inhalt. Gewipte Löschmarken gehören NICHT dazu — dort ist nichts wiederherzustellen.
  const trash=()=>VAULT?VAULT.entries.filter(e=>e.deleted&&!isWiped(e)).sort((a,b)=>ts(b.deleted)-ts(a.deleted)):[];
  const trashById=id=>VAULT?VAULT.entries.find(e=>e.id===id&&e.deleted&&!isWiped(e)):null;
  const fmtDate=iso=>{ const t=ts(iso); return t?new Date(t).toLocaleDateString(LANG==='de'?'de-DE':'en-GB'):'—'; };
  const titleOf=e=>e.title||tr('trash.untitled');

  /* ---------- persistence (wortgleich Alien Pass v1.8) ---------- */
  // Gesperrt während des await → dieser Blob gehört zu einer toten Sitzung. Aufrufer erkennen das an .locked
  // und überspringen ihren Rollback (VAULT ist längst null, ein Rollback schriebe nur einen toten Stand zurück).
  function lockedErr(){ const e=new Error('locked'); e.locked=true; return e; }
  // Rollback-Helfer für die Aufrufer: Snapshot zurückspielen, außer die Sitzung ist zwischendurch gesperrt worden.
  // Rollback nur, wenn der eigene Stand (base = das Array, das der Aufrufer gesetzt hat) noch aktuell ist — sonst spielte ein gescheiterter Schreiber A
  // den Snapshot über die Änderung eines späteren Schreibers B zurück (Audit run-2 #1, Fehlerpfad). Ohne base wie bisher.
  const rollback=(snap,base)=>e=>{ if(e&&e.locked) return; if(VAULT&&(base===undefined||VAULT.entries===base)) VAULT.entries=snap; };
  // Laufende Schreibvorgänge als Kette (Audit run-1 #1): lockSaving wartet darauf, bevor lock() die Sitzung für tot erklärt.
  let inflight=Promise.resolve();
  // Datei hinkt dem Speicher hinterher: ein Write scheiterte (zwei überlappende gescheiterte Writes spielten per Rollback einen nie geschriebenen Stand zurück).
  // Solange das gilt, schreibt commitEditor auch einen „unveränderten“ Entwurf (sonst blieb nach ↶ genau dorthin die Datei alt; Release-Audit v1.10 b2-2).
  let fileStale=false;
  function persist(){ const run=persistOnce(); inflight=inflight.then(()=>run,()=>run).then(()=>{},()=>{}); return run; }
  async function persistOnce(){
    const dek=DEK, kdf=KDF, wrap=WRAP, vault=VAULT;          // Schlüssel-Generation pinnen (lock/changePass während des await)
    if(!dek||!vault) throw lockedErr();
    const list=vault.entries;                                  // Eintragsstand mitpinnen (Audit run-5 #6)
    const entries=purgeTombstones(wipeTrash(vault.entries));   // Wipe/Purge erst NACH erfolgreichem Schreiben committen
    // Dieselbe Vorwärts-Abwehr wie beim Lesen (v1.15, Querfund Alien Pass v1.23 run-13 b-5, verify-v115 W): ein Programmfehler, der ein Hilfsfeld oder einen fremden Typ
    // am Eintrag liegen lässt, scheitert hier beim Schreiben, statt die eigenen Notizen beim nächsten Entsperren als „neuere App-Version“ dauerhaft zu sperren
    if(entries.some(e=>newerType(e)||newerKeys(e))){ toast(tr('err.saveFailed'),{warn:true}); throw new Error('selfcheck'); }
    const body=await encryptBody(Object.assign({},vault,{entries}), dek, kdf);
    // Nachprüfen: das Pinnen allein genügt nicht, der Stand kann während des await veraltet sein (Querfund Sachwert-Tresor v2.9.1).
    if(!DEK||VAULT!==vault) throw lockedErr();                 // zwischenzeitlich gesperrt → NICHT mehr schreiben
    if(vault.entries!==list) return persistOnce();             // Eintragsstand veraltet → neu rechnen statt den alten committen (Schreiber setzen IMMER ein neues Array, Audit run-1 #2)
    if(DEK!==dek||KDF!==kdf||WRAP!==wrap) return persistOnce();    // Passphrase gewechselt → mit dem neuen Schlüssel neu verschlüsseln,
                                                               // sonst überschriebe dieser alte Blob den frischen von changePass
    const s=serializeFile(kdf, wrap, body);
    // Wachstum über die Grenze verhindern; Schrumpfen und Kleinkram (Papierkorb-Marke, Haken) gehen immer, damit man aufräumen kann — aber gemessen an der Größe
    // beim Entsperren (storedLen), nicht am letzten Schreiben, und nie bis an die Lesegrenze heran (Audit run-1b #1: mitwandernde Toleranz = Ratsche)
    if(s.length>MAX_FILE_BYTES&&(s.length>storedLen+4096||s.length>MAX_READ_BYTES-1048576)){ const e=new Error('filefull'); e.fileFull=true; toast(tr('err.fileFull',{m:MAX_FILE_BYTES/1048576}),{warn:true}); throw e; }
    try{ await vaultSet(s); }
    catch(e){ if(VAULT===vault) fileStale=true; toast(tr('err.saveFailed'),{warn:true}); throw e; }   // nur für die eigene Sitzung (ein spät scheiternder Write überlebte sonst die Sperre, Runde 3 a3-3)
    fileStale=false;
    // Nur den EIGENEN Stand committen: auf Android ist vaultSet echt asynchron, ein zweiter Schreiber kann währenddessen vault.entries neu gesetzt haben —
    // die bedingungslose Zuweisung überschrieb dessen Array, seine Rekursion (Zeile oben) schrieb dann den alten Stand als Erfolg (Audit run-2 #1, Lost Update).
    // Wipe/Purge rechnet der spätere Schreiber auf seinem Stand selbst.
    if(VAULT===vault&&vault.entries===list) vault.entries=entries;
  }
  // Inhaltsfehler NACH richtigem Schlüssel (Datei entschlüsselt, Inhalt verletzt eine Grenze oder ist kaputt): kein Fehlversuch, kein Wegwerfen des
  // Fingerabdruck-/PIN-Slots — bis 1.13 zählte doUnlock hier einen Fehlversuch, doBio löschte den Slot, doPin zählte eine falsche PIN (v1.14)
  const contentErr=e=>!!e&&['toomany','format','sketch','body','newer'].includes(e.message);
  const contentMsg=e=>tr({toomany:'err.tooMany',sketch:'err.fileSketch',body:'err.fileBody',newer:'err.fileNewer'}[e.message]||'err.fileContent');
  function fileErrMsg(e){ const c=e&&e.message; return tr(c==='newer'?'err.fileNewer':c==='kdfbounds'?'err.fileBounds':c==='toolarge'?'err.fileLarge':c==='toomany'?'err.tooMany':'err.fileFormat'); }

  /* ---------- boot / setup / unlock / lock ---------- */
  async function boot(){
    loadLockState(); syncCombos();
    let raw; try{ await migrateStore(); raw=await vaultGet(); }catch(_){ screen('lock'); renderPinGate(); renderBioGate(); err('lock-err',tr('err.storeRead')); return; }   // auch hier Riegel und Slots rendern (Audit run-8 #11)
    if(!raw){ screen('setup'); setTimeout(()=>$('setup-pass1').focus(),100); benchKdf(); bioDrop(true,true); pinDrop(); }   // ohne Datei weder Fingerabdruck-Slot (samt Kanarie, v1.16) noch PIN-Slot
    else { screen('lock'); renderPinGate(); setTimeout(()=>$((PIN&&!pinHold)?'lock-pin':'lock-pass').focus(),100); bioProbe(bioAuto); }   // bioAuto wird erst von afterGate() wieder gesetzt (nach „Jetzt sperren“ kein Auto-Prompt bis zur nächsten Entsperrung, Audit run-3)
    const soft=document.documentElement.getAttribute('data-theme')==='soft';
    $('th-dark').classList.toggle('on',!soft); $('th-soft').classList.toggle('on',soft);
  }
  async function benchKdf(){
    if(benchKdf._done) return; benchKdf._done=true;
    $('setup-bench').textContent=tr('bench.run');
    await new Promise(r=>setTimeout(r,250));
    try{
      const t0=performance.now();
      await argon2Raw(passBytes('alien-notes-benchmark'), {m:KDF_DEFAULT.m,t:KDF_DEFAULT.t,p:KDF_DEFAULT.p,salt:rand(16)});
      const ms=Math.round(performance.now()-t0);
      let key='bench.done';
      if(!kdfTouched){ if(ms>2500){ $('setup-kdf').value='32768'; key='bench.light'; } else if(ms<400){ $('setup-kdf').value='131072'; key='bench.strong'; } syncCombo('setup-kdf'); }
      $('setup-bench').textContent=tr(key,{ms});
    }catch(_){ $('setup-bench').textContent=''; }
  }
  async function doSetup(){
    if(doSetup._busy) return; err('setup-err');
    const p1=$('setup-pass1').value, p2=$('setup-pass2').value;
    if(p1.length<12) return err('setup-err',tr('err.setupShort'));
    if(p1!==p2) return err('setup-err',tr('err.setupMismatch'));
    // RegExp-Statics sofort nach der Stärke-Prüfung leeren (v1.15, Querfund Alien Pass v1.23 A1 / Tresor v3.11, verify-v115 SA): RegExp.input hielt sonst die Passphrase
    // während Argon2 und nach einem Schreibfehler bis zur Sperre; das finally leert zusätzlich
    { const c=passCheck(p1); /(?:)/.exec(''); if(c.weak&&!(await ask(tr('confirm.weakPass',{why:whyText(c.why)}),{ok:'dlg.useAnyway'}))) return; }   // Rückfrage, kein Verbot
    if(doSetup._busy||$('setup-pass1').value!==p1) return;      // während der Rückfrage: zweiter Aufruf oder geändertes Feld → nichts anlegen
    const btn=$('setup-btn'), orig=btn.textContent; doSetup._busy=true; btn.disabled=true; btn.textContent=tr('busy.creating');
    try{
      const m=parseInt($('setup-kdf').value,10);
      const kdf={m:[32768,65536,131072].includes(m)?m:KDF_DEFAULT.m, t:KDF_DEFAULT.t, p:KDF_DEFAULT.p, salt:rand(16)};
      const kek=await deriveKek(passBytes(p1), kdf);
      const dekX=await newDek(); const wrap=await wrapDek(dekX, kek, kdf);
      const dek=await unwrapDek(wrap, kek, kdf, false);            // Sitzungsschlüssel nicht extrahierbar
      DEK=dek; KDF=kdf; WRAP=wrap; VAULT=emptyVault();
      await persist();
    }catch(e){ DEK=KDF=WRAP=VAULT=null; return err('setup-err',tr('err.setupFailed')); }
    finally{ doSetup._busy=false; btn.disabled=false; btn.textContent=orig; /(?:)/.exec(''); }
    $('setup-pass1').value=$('setup-pass2').value=''; $('setup-meter').textContent='';
    pendingFile=null;   // ein gemerkter Dateiverweis gehört nie in eine NEU eingerichtete Notizen-Datei (INFO Alien Pass Audit run-9 #4)
    enterApp(); toast(tr('toast.vaultCreated'));
  }
  async function doUnlock(){
    if(doUnlock._busy||doPin._busy) return; err('lock-err');                         // nicht neben einem PIN-Argon2 (Audit run-8); ein hängender Fingerabdruck-Prompt darf die Passphrase NICHT blockieren
    loadLockState();                                                                   // Stand eines anderen Tabs übernehmen
    const now=Date.now(); if(now<lockedUntil) return err('lock-err',tr('err.wait',{s:Math.ceil((lockedUntil-now)/1000)}));
    // Passphrase vor dem ersten await lesen (v1.16, wie Tresor v3.13): ging die App während vaultGet in den Hintergrund, leerte clearGateInputs das Feld, und die
    // leere Eingabe zählte als Fehlversuch. Leer: nie ableiten, kein Fehlversuch, eigene Meldung (v1.16, Querfund Ausgaben-Tracker run-3 #8)
    const pass=$('lock-pass').value; if(!pass) return err('lock-err',tr('err.passEmpty'));
    // Die Eingabe beweist, dass die App sichtbar ist: ein ausgebliebenes „zurück“-Signal gilt als nachgeholt, sonst zählte das nächste Weggehen ab dem alten Stand
    // (v1.16, Tresor-Audit run-13 A2-2). Nur ohne Desktop-Hülle und bei sichtbarem Dokument: die Hülle meldet das Minimieren aus dem Hauptprozess, ein Entsperren
    // im minimierten Fenster (nur per Programm möglich) darf „sofort“ nicht aufheben (verify-desk, mit der Tresor-Fassung gemessen rot).
    // h0 = Wegzeit während der Ableitung (v1.16, Querfund Ausgaben-Tracker run-2 Q3, wie Alien Pass v1.25)
    // Marke und Rücksetzen VOR dem ersten await (run-14 c-1): vaultGet ist auf Android ein asynchroner Plugin-Aufruf — eine Abwesenheit, die während des Lesens begann
    // und endete, fehlte sonst in der Messung (Tresor/Pass lesen synchron)
    if(!DESK&&!document.hidden){ bgAway=false; hiddenAt=0; } let h0=awayMark();
    // Riegel SOFORT, vor dem ersten await (vaultGet ist seit dem Dateispeicher asynchron): sonst passierten zwei Pforten gleichzeitig die _busy-Prüfung
    const btn=$('unlock-btn'), orig=btn.textContent; doUnlock._busy=true; btn.disabled=true; btn.textContent=tr('busy.decrypting'); renderBioGate(); renderPinGate();   // Fingerabdruck- und PIN-Knopf solange aus
    const release=()=>{ doUnlock._busy=false; btn.disabled=false; btn.textContent=orig; renderBioGate(); renderPinGate(); };
    let raw; try{ raw=await vaultGet(); }catch(_){ release(); $('lock-pass').value=''; maskInputs('#screen-lock'); return err('lock-err',tr('err.storeRead')); } if(!raw){ release(); return boot(); }
    let f; try{ f=parseFile(raw); }catch(e){ release(); $('lock-pass').value=''; maskInputs('#screen-lock'); return err('lock-err',fileErrMsg(e)); }
    const gen=bioGen;                                                                  // Generation: gewinnt zwischendurch der Fingerabdruck, verfällt dieses Ergebnis (Audit run-3 #1)
    let u0=null;
    try{
      u0=brakePre();                                                                   // Versuch VOR der Ableitung zählen und speichern (v1.16, siehe brakePre)
      const kek=await deriveKek(passBytes(pass), f.kdf);
      const dek=await unwrapDek(f.wrap, kek, f.kdf, false);
      brakeUndo(u0);                                                                   // Passphrase stimmt: kein Fehlversuch (gelöscht wird der Zähler erst mit der Sitzung)
      { const bb=bioBlob(); if(bb&&!bb.k&&bioWrapOk(bb,f.wrap)) bioAddK(f.kdf, bb.w); }   // wrap-AAD hat den Kopf bestätigt, der Blob gehört zu genau diesem wrap
      const dekX=(bioNeedsRearm&&BIO&&bioMarker())?await unwrapDek(f.wrap, kek, f.kdf, true):null;   // nur zum Neu-Bewaffnen des Fingerabdruck-Slots nach Neustart
      const obj=await decryptBody(f.body, dek, f.kdf);
      // Sitzung VOR dem Aufbereiten prüfen (v1.15, Querfund Alien Pass v1.23 run-13 r2b-2, verify-v115 L): gesperrt oder andere Pforte schneller → die entschlüsselte
      // Datei nicht mehr anfassen; sanitizeVault legte sonst den Aegis-Schlüssel über seine Regex-Prüfungen in die Statics des Sperrbildschirms
      if(gen!==bioGen||DEK||pendingUnlock){ $('lock-pass').value=''; maskInputs('#screen-lock'); return; }   // eine andere Pforte hat die Sitzung schon geöffnet: nichts überschreiben
      // Statics nach dem Aufbereiten leeren, auch bei einem Inhaltsfehler (v1.15, Release-Audit run-13 a-1/a-3): normalizeTotp ließ den Aegis-Schlüssel, line() bei
      // „zu viele Notizen“ einen Notiztitel in RegExp.input — nach „Abbrechen“ der Hürde bzw. der Fehlermeldung stand er auf dem Sperrbildschirm
      let v; try{ v=sanitizeVault(obj); }finally{ /(?:)/.exec(''); }   // auch lokal: Whitelist beim Unlock
      if(v.totp){ pendingUnlock={dek, kdf:f.kdf, wrap:f.wrap, vault:v}; }   // Aegis-Hürde: Schlüssel erst nach Code-Prüfung in die Sitzung
      else { DEK=dek; KDF=f.kdf; WRAP=f.wrap; VAULT=v; clearFails(); }
      bioRearmDek=dekX;
      // Z2 (v1.15, Querfund Alien Pass v1.23, verify-v115 Z2): nach „Datei passt nicht zum Fingerabdruck“ und Zurückspielen des Backups zeigte die Karte „aus“,
      // obwohl Blob und Keystore-Slot heil sind — erst die nächste Sperre brachte den Knopf zurück. Passt der Blob jetzt wieder zur Datei, gilt der Slot wie vor dem Abweisen.
      if(bioMismatch){ bioMismatch=false; const bb=bioBlob(); if(BIO&&bb&&bioWrapOk(bb,f.wrap,f.kdf)) bioArmed=true; }
    }catch(e){
      // Vorab-Zählung berichtigen: ist u0 noch offen, scheiterte die Ableitung bzw. das Auspacken (falsche Passphrase) — Fehlversuch, außer die Sitzung ist
      // inzwischen anders offen bzw. gesperrt (dann nur zurücknehmen). Ein Inhaltsfehler kommt erst nach brakeUndo und zählt nie.
      const late=gen!==bioGen||DEK||pendingUnlock;
      if(u0&&brakeSpec.has(u0)){ if(late) brakeUndo(u0); else brakeFail(u0); }
      if(late){ $('lock-pass').value=''; maskInputs('#screen-lock'); return; }   // verspäteter Fehlversuch darf keine offene Sitzung stören
      if(contentErr(e)){ $('lock-pass').value=''; maskInputs('#screen-lock'); return err('lock-err',contentMsg(e)); }   // Schlüssel stimmte: kein Fehlversuch
      $('lock-pass').value=''; maskInputs('#screen-lock');                    // Fehlversuch: Eingabe nie stehen lassen (Audit run-2 #1)
      return err('lock-err',tr('err.wrongPass'));
    }finally{ release(); /(?:)/.exec(''); }
    if(awayTooLong(h0)){ lock(); toast(tr('toast.autolocked')); return; }   // während der Ableitung zu lange weg (Prozess eingefroren, Bildschirm aus): gleich wieder sperren (v1.16)
    afterGate();
  }
  // Gemeinsamer Abschluss von Passphrase- und Fingerabdruck-Pfad: Eingaben leeren, Aegis-Wartestellung oder App
  function afterGate(){
    $('lock-pass').value=''; $('lock-pin').value=''; maskInputs('#screen-lock'); bioMsg(''); pinMsg(''); bioAuto=true;
    openAt=performance.now(); if(!bgAway) hidOpen=true;   // Sitzung offen und sichtbar; die ersten 2 s deckt openAt ab (v1.16, Tresor-Audit run-13 A-1/A2-3, siehe awayLimit)
    if(pendingUnlock){ if(leaveGate()) return; screen('totp'); $('totp-code').value=''; err('totp-err'); resetIdle(); setTimeout(()=>$('totp-code').focus(),100); return; }   // Idle-Sperre gilt auch in der Wartestellung
    releaseHolds(); enterApp();
  }
  // Riegel („Jetzt sperren“) erst lösen, wenn die LETZTE Pforte bestanden ist — bei gesetzter Aegis-Hürde also erst nach dem Code (Audit run-8 #12)
  function releaseHolds(){ setBioHold(false); pinHold=false; renderPinGate(); }
  async function doTotp(){
    if(doTotp._busy||!pendingUnlock) return; err('totp-err');
    loadLockState();
    const now=Date.now(); if(now<lockedUntil) return err('totp-err',tr('err.wait',{s:Math.ceil((lockedUntil-now)/1000)}));
    const code=$('totp-code').value.trim(); if(!/^\d{6,8}$/.test(code)) return err('totp-err',tr('err.totp6'));
    doTotp._busy=true; const u0=brakePre();                          // Versuch VOR der Prüfung zählen (v1.16, siehe brakePre)
    try{
      const p=pendingUnlock; const good=await totpValid(p.vault.totp, code);
      if(pendingUnlock!==p){ brakeUndo(u0); return; }                 // zwischendurch gesperrt: weder zählen noch setzen
      if(!good){ brakeFail(u0); return err('totp-err',tr('err.totpSetupBad')); }
      brakeUndo(u0); DEK=p.dek; KDF=p.kdf; WRAP=p.wrap; VAULT=p.vault; pendingUnlock=null; clearFails();
    }finally{ if(brakeSpec.has(u0)) brakeFail(u0); doTotp._busy=false; $('totp-code').value=''; }   // Wurf in der Prüfung: bleibt gezählt
    releaseHolds(); enterApp();
  }
  function cancelTotp(){ clearIdle(); pendingUnlock=null; bioRearmDek=null; bioGen++; bioAuto=false; $('totp-code').value=''; err('totp-err'); /(?:)/.exec(''); boot(); }   // bioAuto=false: sonst Prompt-Schleife Fingerabdruck → Hürde → Abbruch → Fingerabdruck
  // Fehlversuchs-Bremse überlebt einen Neustart (außerhalb der verschlüsselten Datei, enthält nichts Geheimes)
  const LOCK_KEY='ai-notes-lock';
  // Der Zähler wird bei JEDEM Fehlversuch gespeichert und nur durch einen Erfolg (clearFails) gelöscht — kein Ablauf nach Zeit: am entsperrten Handy
  // kontrolliert ein Angreifer die Uhr (Querfund Sachwert-Tresor Audit run-5 #2). Gespeichert wird max(lockedUntil, Vorab-Wartezeiten laufender Versuche).
  function saveLockState(){ try{ if(failCount>0){ let u=lockedUntil; for(const t of brakeSpec) u=Math.max(u,t.u); localStorage.setItem(LOCK_KEY, JSON.stringify({f:failCount,u})); } else { brakeSpec.clear(); localStorage.removeItem(LOCK_KEY); } }catch(_){} }
  // Versuch VORAUS zählen (v1.16, wie Alien Pass v1.25 / Tresor v3.13 — NICHT rückbauen): localStorage legt Chromium erst Sekunden später auf die Platte. Wurde die App
  // kurz nach „Falsche Passphrase“ hart beendet, fehlte der Fehlversuch nach dem Neustart. doUnlock und doTotp zählen den Versuch darum VOR der Ableitung bzw.
  // Code-Prüfung und speichern ihn samt der Wartezeit, die ein Fehlschlag brächte (brakePre); das Ergebnis berichtigt: richtige Passphrase, zwischendurch gesperrt oder
  // eine andere Pforte schneller nimmt den Vorab-Anteil zurück (brakeUndo), ein Fehlschlag setzt die Wartezeit ab jetzt (brakeFail). Die Vorab-Wartezeit steht nur im
  // Speicher (je Versuch ein Token {u} in brakeSpec), lockedUntil bleibt unberührt; loadLockState übernimmt ein eigenes Token-u nie (brakeOwn).
  const brakeSpec=new Set();
  const brakeOwn=u=>{ for(const t of brakeSpec) if(t.u===u) return true; return false; };
  const brakeWait=n=>n>=3?Math.min(30,(n-2)*2)*1000:0;
  function brakePre(){ failCount++; const t={u:failCount>=3?Date.now()+brakeWait(failCount):0}; brakeSpec.add(t); saveLockState(); return t; }
  function brakeUndo(t){ brakeSpec.delete(t); failCount=Math.max(0,failCount-1); saveLockState(); }
  function brakeFail(t){ brakeSpec.delete(t); if(failCount>=3) lockedUntil=Date.now()+brakeWait(failCount); saveLockState(); }
  function clearFails(){ failCount=0; lockedUntil=0; saveLockState(); }
  // Übernehmen: Zähler als Maximum aus RAM und Speicher, Wartezeit höchstens 30 s voraus — ein Eintrag weit in der Zukunft wird gekappt statt verworfen.
  // Kappen UND speichern (v1.16, Querfund Ausgaben-Tracker run-3 #1): nur beim Einlesen gekappt, blieben RAM-Wert und gespeichertes u ungekappt — nach Uhr vor, drei
  // Fehlversuchen und Uhr zurück meldete der nächste Versuch eine Wartezeit bis zum falschen Datum, nach dem Neuladen galten dauerhaft 30 s. f bleibt unberührt.
  function loadLockState(){ try{ const o=JSON.parse(localStorage.getItem(LOCK_KEY)||'null'); const n=Date.now();
    if(o&&Number.isInteger(o.f)&&o.f>0&&o.f<100000){ failCount=Math.max(failCount,o.f);
      if(Number.isFinite(o.u)&&o.u>n&&!brakeOwn(o.u)) lockedUntil=Math.max(lockedUntil,o.u); } }catch(_){}
    const n=Date.now(); if(lockedUntil>n+30000){ lockedUntil=n+30000; saveLockState(); } }
  // Sperr-/Setup-/Import-Eingaben leeren und maskieren — beim Verstecken der App und nach jedem Fehlversuch (Gate-Hygiene, Audit run-2 #1)
  const GATE_IDS=['lock-pass','lock-pin','setup-pass1','setup-pass2','import-pass','totp-code','bio-pass','cp-cur','cp1','cp2','pin-new','pin-rep','pin-pass'];
  function clearGateInputs(){ GATE_IDS.forEach(id=>{ const n=$(id); if(n) n.value=''; }); maskInputs('#screen-lock'); maskInputs('#screen-setup'); maskInputs('#tab-settings'); maskInputs('#tab-backup'); err('lock-err'); pinMsg(''); bioMsg(''); }   // auch die Passphrase-Felder in den Einstellungen (Audit run-3); Fehlversuch-Hinweise ebenso (Audit run-8 #8)
  /* ===== KIT: Auge im Passwortfeld ===== */
  // Auge beim Tippen (v1.6, aus Alien Pass v1.17): Chromium setzt beim type-Wechsel die Auswahl auf 0, Chromium 152 (Electron) nach einem echten
  // Mausklick sogar erst VERSPÄTET (selectionchange nach dem click) — darum sofort UND per setTimeout wiederherstellen, nur bei unverändertem Fokus/Typ/Wert.
  function setEye(b,on){ b.setAttribute('aria-pressed',on?'true':'false'); b.dataset.showpass.split(',').forEach(id=>{ const f=$(id); if(!f) return;
    const keep=document.activeElement===f, s=f.selectionStart, e=f.selectionEnd, d=f.selectionDirection||'none', v=f.value, ty=on?'text':'password';
    f.type=ty; if(!keep||s==null) return;
    // Beim Aufdecken eine Markierung nicht als Klartext-Markierung wiederherstellen (X11 legt markierten Text in PRIMARY) — Cursor ans Ende (Release-Audit v1.6 B-V1)
    const s2=on&&s!==e?e:s;
    const put=()=>{ if(document.activeElement===f&&f.type===ty&&f.value===v) try{ f.setSelectionRange(s2,e,d); }catch(_){} };
    put(); setTimeout(put,0); }); }
  function togglePass(_,b){ if(b) setEye(b,b.getAttribute('aria-pressed')!=='true'); }
  function maskInputs(scope){ document.querySelectorAll((scope||'')+' [data-showpass]').forEach(b=>setEye(b,false)); }
  function eyeWrap(inp){ const w=el('div','pw-wrap'), b=el('button','pw-eye'); b.type='button'; b.dataset.showpass=inp.id; b.setAttribute('aria-pressed','false'); b.title=tr('pw.toggle');
    if(inp.parentNode) inp.parentNode.insertBefore(w,inp); w.append(inp,b); return w; }
  function enhancePassFields(){ document.querySelectorAll('input[type=password]').forEach(i=>{ if(i.id&&!i.closest('.pw-wrap')) eyeWrap(i); }); }
  // Code mit ±1 Zeitfenster prüfen (Uhrenabweichung)
  async function totpValid(t, code){ const now=Date.now(); for(const d of [-1,0,1]){ if(await totpCode(t, now+d*t.period*1000)===code) return true; } return false; }
  // Beim Verlassen eines Gate-Bildschirms: wurde das Fenster schon während Argon2 versteckt, galt onHidden noch für „gesperrt“ —
  // bei „sofort“ jetzt nachholen statt die Notizen offen zu lassen (Audit run-7, Härtung)
  function leaveGate(){ if(DESK&&clipOwnedAt) clearClip(); if(bgAway&&settings().bgLock===0){ lock(); toast(tr('toast.autolocked')); return true; } return false; }
  function enterApp(){ if(leaveGate()) return; applySecure(settings().secure!==0); screen('app'); tab('list'); renderAll(); resetIdle(); dropExports();
    if(storedLen>MAX_FILE_BYTES) toast(tr('toast.fileOver',{m:MAX_FILE_BYTES/1048576}));   // Datei über der Schreibgrenze (älterer Build oder fremde Datei): ehrlich sagen, was noch gespeichert wird
    // Die Frist der gemerkten Datei endet mit dem Entsperren: danach darf runLate() warten, ohne dass sie still verfällt (v1.16, Tresor-Audit run-13 R3-1).
    // Sperrt die 60-s-Regel die Sitzung vor dem Verbrauch, entscheidet das nächste Entsperren neu, dann mit „verfallen“ (bewusst, sichere Richtung, run-14 c-3).
    // d<0: Uhr zurückgestellt = verfallen (Audit Tresor run-6 / Alien Pass run-9); die Meldung kommt mit runPendingFile
    if(pendingFile){ const d=Date.now()-pendingFile.at; if(d<0||d>PENDING_FILE_MS) pendingFile.expired=true; }
    enterLate(); }
  // Vorgemerktes (Import-Datei, Hinweis zum nicht geschriebenen Export, Neu-Einrichtung des Fingerabdrucks) erst verbrauchen, wenn feststeht, dass die Sitzung offen
  // bleibt: die App ist sichtbar, und eine während der Ableitung aufgelaufene Wegzeit hat nicht gleich wieder gesperrt — sonst ging die Datei dabei still verloren
  // (v1.16, Tresor-Audit run-13 A2-1). Im Hintergrund wartet es auf onShown().
  let lateTimer=null, lateDue=false; const LATE_MS=150;
  function enterLate(){ lateDue=true; clearTimeout(lateTimer); lateTimer=setTimeout(runLate,LATE_MS); }
  function runLate(){ if(!lateDue||!VAULT||bgAway) return; lateDue=false; runPendingFile();
    if(exportDropped){ exportDropped=false; toast(tr('exp.dropped'),{ms:8000}); }
    if(bioRearmDek){ const d=bioRearmDek; bioRearmDek=null; bioArm(d, KDF, WRAP, true).then(ok=>{ if(ok) toast(tr('bio.rearmed')); if(VAULT) renderSettings(); }); } }   // nach Neustart: Slot mit frischem Zufall neu bewaffnen; if(VAULT): während der Neu-Einrichtung gesperrt → sonst TypeError
  // keepClip (v1.3, aus Alien Pass v1.11): nur die Sofort-Sperre beim Verstecken (bgLock=0) setzt es — Kopiertes bleibt dann bis zum laufenden Zeitgeber
  // stehen (der native Pfad löscht auch im Hintergrund), sonst wäre Kopieren in eine andere App mit „sofort“ unmöglich (Gerätetest Alien Pass 26.09.2026).
  // Ohne Zeitgeber („nur beim Sperren“) und bei jeder anderen Sperre wird wie bisher sofort geleert. Der Schlüssel selbst geht in jedem Fall sofort weg.
  // `===true`: lock steht im App-Export — ein künftiges data-action="lock" reichte sonst ein Event als truthy keepClip durch (Diff-Review Alien Pass v1.11).
  function lock(keepClip){
    // Stehen bleibt nur eine echte KOPIE (clipCopied) — eine bloße Markierung (Maus, Tab, Taste) startet die Frist auch, wird beim Sperren aber gelöscht (Release-Audit v1.7 R2-N1)
    if(flushSelAll) flushSelAll();   // vor clearClip: eine gerade per Strg+A gemachte Markierung soll mitgelöscht werden
    // Sperre bei gehaltener Maustaste (Strg+L, Zeitgeber, Minimieren bei „sofort“): die Markierung ist noch nicht gemeldet (das geschieht erst im mouseup) —
    // jetzt melden, damit clearClip sie mitlöscht (v1.14, Release-Audit run-12 b2-2; den älteren Stand nach einem Nachrollen merkt die Hülle dazu)
    if(DESK&&reportSel) reportSel();
    if(selReset) selReset();
    clearIdle(); if(!(keepClip===true&&clipCopied&&clipOwnedAt&&clipTimer)) clearClip(); clearTimeout(autosaveTimer); autosaveTimer=null; applySecure(true);
    // editBase: canon-JSON der letzten Notiz — beim Sperren leeren (Release-Audit v1.9 Runde 2 a2-4)
    DEK=null; KDF=null; WRAP=null; VAULT=null; fileStale=false; editId=null; editBase=null; editing=false; pendingImport=null; search=''; catFilter=null; favFilter=false; openFilter=false; selMode=false; selIds=new Set(); shownIds=[];
    pendingUnlock=null; pendingSecret=null; pendingOtpauth='';
    bioGen++; bioRearmDek=null; bioArmed=false; bioNeedsRearm=false; bioMismatch=false;   // laufende Fingerabdruck-Vorgänge verfallen (Generation)
    clearRendered(); screen('lock'); boot();   // Sperrbildschirm sofort; boot() liest die Datei asynchron nach (Android-Plugin)
    /(?:)/.exec('');   // RegExp.input/lastMatch/leftContext leeren: hielten nach der Sperre den letzten Treffer, z. B. die Vorschauzeile einer Notiz (preview(), gemessen v1.12; Querfund Tresor v3.10.1 Q-1)
  }
  // Nach dem Sperren darf nichts Entschlüsseltes im DOM oder in Formularfeldern bleiben
  function clearRendered(){
    clearItemRows(); histClear(); skReset();   // Skizze (v1.14): Fläche, Puffer, Striche, Zeiger weg; statt nur replaceChildren: setzt auch composing/enterAfterComp zurück, sonst hielten sie das losgelöste Feld fest (a2-2/a2-3); Verlauf weg (v1.10)
    ['entry-list','backup-hint','cat-chips','cat-menu','dlg-cat-menu','trash-list','md-view','cp-meter','setup-meter','bio-alert-list','bio-alert'].forEach(id=>{ const n=$(id); if(n) n.replaceChildren(); });
    ['bk-msg','import-msg','sn-msg','about-line','trash-msg','trash-n','ed-count','ed-meta','add-title','totp-secret'].forEach(id=>{ const n=$(id); if(n) n.textContent=''; });
    ['f-title','f-cat','f-body','search','import-pass','cp-cur','cp1','cp2','lock-pass','lock-pin','pin-new','pin-rep','pin-pass','setup-pass1','setup-pass2','totp-code','totp-verify','bio-pass','vault-file','sn-file'].forEach(id=>{ const n=$(id); if(n) n.value=''; });
    ['f-fav','f-pinned','f-md','f-hide','bio-keep','set-secure'].forEach(id=>{ const n=$(id); if(n) n.checked=false; });   // „auch nach Neustart“ nie stehen lassen (ab Werk aus)
    setEntryType('text'); setMdMode('edit'); err('add-err'); err('cp-err'); err('lock-err'); err('setup-err'); err('totp-err'); err('totp-setup-err'); err('bio-err'); bioMsg(''); err('pin-err'); pinMsg('');
    // dlgPrev=null: beim Sperren den Fokus nicht ins Feld von vorher zurückgeben — Chromium stellte dort dessen Markierung wieder her (v1.16, Querfund Sachwert-Tresor run-12 d-H2)
    maskInputs(''); closeMenus(); dlgPrev=null; dialogClose(false); hideToast();   // offene Rückfrage verfällt, der Aufrufer sieht false; Toast samt „Rückgängig“ weg
    hide('help-overlay'); hide('import-pass-box'); hide('totp-setup'); hide('sel-bar'); document.documentElement.classList.remove('selmode');
    doImportVault._busy=false; const ib=$('import-btn'); if(ib){ ib.disabled=false; }
    tab('list');   // sonst stünde nach dem Entsperren die (leere) Papierkorb-Ansicht offen
  }

  /* ---------- Auto-Lock: Idle + Hintergrund (unabhängig voneinander; Defaults lockerer als Alien Pass, BG_NEVER = nie) ---------- */
  let idleTimer=null, lastActivity=0, hiddenAt=0;
  const settings=()=>VAULT?VAULT.settings:(pendingUnlock?pendingUnlock.vault.settings:SETTINGS_DEFAULT);
  // Wegzeit (v1.16, wie Alien Pass v1.25 und Tresor v3.13 — NICHT rückbauen): hideSeq zählt jedes Verstecken (bioArm unterscheidet damit eine Unterbrechung vom
  // bewussten Abbrechen), hiddenTotal summiert die Date.now-Wegzeit, nativeTotal die uhrfeste der MainActivity ('aiaway', nur Android), awaySeq jede uhrfeste Meldung.
  // awaySince(awayMark()) = Wegzeit seit der Marke, das Maximum beider Messungen. awayCap = die kleinere gesetzte Regel (Hintergrund-Sperre bgLock in s, Auto-Sperre
  // autolock in min), 0 = keine: „nie“ und „aus“ zusammen sperren nie, auch nicht bei verstellter Uhr (Entscheidung Nutzer 18.12.2026).
  // AUTH_AWAY_MS: eine Abwesenheit WÄHREND einer Ableitung (Passphrase, Fingerabdruck) verfiel bisher, wenn Verstecken und Zurückkehren beide hineinfielen —
  // die Notizen öffneten, obwohl niemand mehr davorsaß (Querfund Ausgaben-Tracker run-2 Q3). Schwelle dort: awayCap, höchstens 60 s.
  // Dieselbe Schwelle gilt beim Zurückkehren (awayLimit, Tresor-Audit run-13 A-1, Entscheidung Nutzer 18.12.2026), wenn die Sitzung beim Verstecken noch zu war
  // (hidOpen: das Entsperren wurde im Hintergrund fertig) oder erst seit höchstens 2 s offen ist (openAt: Argon2 blockiert den Haupt-Thread, aufgelaufene Meldungen
  // kommen erst nach dem Öffnen an).
  let hideSeq=0, hiddenTotal=0, nativeTotal=0, awaySeq=0, hidOpen=true, openAt=-1e9; const AUTH_AWAY_MS=60000;
  function awayCap(s){ let a=0; if(s.bgLock>0) a=s.bgLock*1000; if(s.autolock>0){ const m=s.autolock*60000; a=a?Math.min(a,m):m; } return a; }
  function awayLimit(a){ return hidOpen&&performance.now()-openAt>2000?a:Math.min(AUTH_AWAY_MS,a); }
  // Eine schon laufende Abwesenheit gehört zur Marke: bliebe ein „zurück“-Signal aus, sperrte sonst jede richtige Passphrase sofort wieder (Tresor-Audit run-13 A-3)
  function awayMark(){ return {h:hiddenTotal+(bgAway&&hiddenAt?Math.max(0,Date.now()-hiddenAt):0), n:nativeTotal, s:hideSeq, a:awaySeq}; }
  function awaySince(m){ const d=hiddenTotal-m.h+(bgAway&&hiddenAt?Math.max(0,Date.now()-hiddenAt):0); return Math.max(d, nativeTotal-m.n); }
  // Nach dem Auspacken (doUnlock, doBio; settings() ist dann die der eben geöffneten Datei): Hintergrund-Sperre „sofort“ (bgLock 0) → JEDE Abwesenheit seit der Marke
  // sperrt — ein Verstecken (hideSeq, auch Minimieren am Desktop), eine uhrfeste Meldung (awaySeq, auch 0 ms: aiaway kommt nur nach onStop) oder die App ist gerade
  // versteckt (wie Alien Pass v1.25 r2bc-4); onHidden sperrt während einer Ableitung nicht (die Einstellung der Datei ist dort noch unbekannt). Sonst mehr als
  // min(AUTH_AWAY_MS, awayCap).
  function awayTooLong(m){ const s=settings(); if(s.bgLock===0) return hideSeq!==m.s||awaySeq!==m.a||bgAway; const a=awayCap(s); return a>0&&awaySince(m)>Math.min(AUTH_AWAY_MS,a); }
  function clearIdle(){ if(idleTimer){ clearTimeout(idleTimer); idleTimer=null; } }
  function resetIdle(){ clearIdle(); if(!DEK&&!pendingUnlock) return; const mins=settings().autolock; if(!mins) return; idleTimer=setTimeout(()=>{ clearIdle(); lockSaving('toast.autolocked'); }, mins*60000); }
  // Sperren mit Editor-Sicherung: erst den Autosave-Persist zu Ende laufen lassen (AES-GCM, Millisekunden), DANN sperren — sonst
  // verwirft persist() den Stand als „tote Sitzung“ und die letzte Änderung wäre weg. Ohne offenen Editor sperrt es im nächsten Mikrotask.
  // Sperre wartet den eigenen Commit UND alle laufenden Persists ab (Kette inflight), höchstens 5 s — sonst verwarf lock() einen laufenden Autosave still (Audit run-1 #1).
  function lockSaving(toastKey, keepClip){ const p=commitEditor(true); const all=Promise.all([p&&p.then?p:Promise.resolve(), inflight]).then(()=>{},()=>{});
    Promise.race([all, new Promise(r=>setTimeout(r,5000))]).then(()=>{ if(!DEK&&!pendingUnlock) return; lock(keepClip===true); if(toastKey) toast(tr(toastKey)); }); }
  function activity(){ if(!DEK&&!pendingUnlock) return; const n=Date.now(), d=n-lastActivity; if(d>=0&&d<5000) return; lastActivity=n; resetIdle(); }   // d<0: Uhr zurückgestellt — sonst verlängerte Aktivität die Sperre bis zum alten Stand nicht mehr (v1.16, Tresor-Audit run-13 A-2)
  ['click','keydown','touchstart','scroll','mousemove'].forEach(ev=>document.addEventListener(ev, activity, {passive:true}));
  let bgAway=false;
  function onHidden(){
    if(bgAway) return; bgAway=true; hideSeq++; hidOpen=!!(DEK||pendingUnlock);
    // ein noch offenes Strg+A ZUERST melden: clearGateInputs leert sonst das Feld, und die markierte Passphrase bliebe ungemeldet in PRIMARY (Release-Audit v1.9 R3a-1)
    if(flushSelAll) flushSelAll();
    hiddenAt=Date.now(); if(DESK&&reportSel) reportSel(); if(selForget) selForget(); clearGateInputs(); if(DESK&&!DEK&&clipOwnedAt&&!clipCopied) clearClip();   // gesperrt: Markierungen sofort weg; eine gesperrt kopierte Passphrase bleibt bis zur Frist (Pass B-4)
    if((DEK||pendingUnlock)&&settings().bgLock===0){ lockSaving(null, true); }   // „sofort“: Editor-Stand sichern, dann sperren; getippte Passphrasen nie stehen lassen; Kopiertes bleibt bis zum Zeitgeber (v1.3)
    else if(DEK&&editing) commitEditor(true);                          // sonst nur den Editor-Stand sichern, bevor Android die App einfriert
  }
  function onShown(){
    if(!bgAway) return; bgAway=false;
    // Uhr im Hintergrund zurückgestellt = Wegzeit unbekannt = lang; bis 5 s ist eine automatische Korrektur (v1.16, Querfund Ausgaben-Tracker run-2 Q2,
    // Tresor-Audit run-13 A-5; ein TEILWEISES Zurückstellen fängt die uhrfeste Meldung 'aiaway' unten)
    const d=hiddenAt?Date.now()-hiddenAt:0, away=d<-5000?1e9:Math.max(0,d); hiddenAt=0; hiddenTotal+=away;
    if(clipOwnedAt&&(clipDue||(clipDeadline&&Date.now()>=clipDeadline))) clearClip();   // Frist aus armClip(), nicht settings(): gesperrt kennt settings() die Einstellung nicht mehr (v1.3)
    if(!DEK&&!pendingUnlock){ if(bioArmed&&bioAuto&&!$('screen-lock').classList.contains('hidden')) doBio(); return; }   // zurück auf dem Sperrbildschirm: Fingerabdruck anbieten
    const a=awayCap(settings());   // BG_NEVER (-1): nie durch Hintergrund sperren — die Idle-Regel gilt trotzdem, wenn gesetzt
    if(a>0&&away>awayLimit(a)){ lockSaving('toast.autolocked'); }   // auch bei zurückgestellter Uhr (1e9): sperren statt den Zeitgeber neu zu starten (v1.16)
    else { resetIdle(); if(lateDue) enterLate(); }
  }
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) onHidden(); else onShown(); });
  // Uhrfeste Wegzeit (v1.16, Querfund Ausgaben-Tracker run-3 #5, wie Alien Pass v1.25 — NICHT rückbauen): Date.now hängt an der einstellbaren Systemuhr, ein teilweises
  // Zurückstellen bei schlafendem Gerät umging die Hintergrund-Sperre. Die MainActivity (patch-hardening.mjs) misst die Zeit zwischen onStop und onStart mit
  // SystemClock.elapsedRealtime() (läuft im Tiefschlaf weiter, ohne Root nicht verstellbar) und meldet sie als Fensterereignis 'aiaway' {ms}. Ergänzt die
  // Date.now-Messung, ersetzt sie nicht; Browser und Desktop-Hülle melden nichts. Die Reihenfolge zu visibilitychange ist nicht garantiert.
  // „sofort“ (bgLock 0): jede Meldung sperrt (sie kommt nur nach onStop; wie Alien Pass v1.25 c-4), Kopiertes bleibt wie in onHidden bis zum Zeitgeber.
  window.addEventListener('aiaway',ev=>{ const ms=Number(ev&&ev.ms); if(!Number.isFinite(ms)||ms<0) return; nativeTotal+=ms; awaySeq++;
    if(!DEK&&!pendingUnlock) return; const s=settings();
    if(s.bgLock===0){ lockSaving('toast.autolocked', true); return; }
    const a=awayCap(s); if(a>0&&ms>awayLimit(a)) lockSaving('toast.autolocked'); });
  // Gesperrt und Fensterwechsel: eine bloße Markierung (Passphrase per Strg+A/Tab) sofort aus der Auswahl, eine echte Kopie bleibt zum Einfügen im anderen
  // Fenster (Querfund Alien Pass Release-Audit v1.19 B-3, wie Sachwert-Tresor v3.7 B-3)
  // Entsperrt ebenso, wenn die letzte Meldung aus einem dieser Felder kam (Passphrase-Wechsel/PIN in den Einstellungen): clearGateInputs leert das Feld,
  // die Markierung läge sonst bis zur Frist weiter in PRIMARY (Release-Audit v1.8 B-1). Eine Markierung im Notiztext bleibt per Mittelklick nutzbar.
  // Vor clearGateInputs zuerst die offene Markierung melden (v1.15, Querfund Alien Pass v1.23 run-13 na-2): bei gehaltener Maustaste in einem Gate-Feld
  // (Fensterwechsel, Minimieren) leerte clearGateInputs das Feld, bevor etwas gemeldet war — die Passphrase-Markierung blieb nach Frist und Entsperren in PRIMARY. onHidden ebenso.
  if(DESK&&typeof DESK.onBackground==='function') DESK.onBackground(h=>{ if(h==='blur'){ if(flushSelAll) flushSelAll(); if(reportSel) reportSel(); if(selForget) selForget(); const g=clipGateSel; clearGateInputs(); if((!DEK||g)&&clipOwnedAt&&!clipCopied) clearClip(); } else if(h) onHidden(); else onShown(); });
  if(DESK&&typeof DESK.onLock==='function') DESK.onLock(()=>{ if(DEK||pendingUnlock) lockSaving(); });   // Hülle meldet Ruhezustand/Bildschirmsperre — im Flatpak wirkungslos (kein logind im Käfig), Handbuch sagt es

  /* ---------- Zwischenablage (synchron im Klick-Handler aufrufen!) — wortgleich Alien Pass ---------- */
  // fbCopy (v1.13): solange fallbackCopy läuft, löst ihr execCommand('copy') synchron ein eigenes copy-Ereignis aus — der copy-Listener unten lässt es durch
  let fbCopy=false;
  function fallbackCopy(text){ let ta=null; try{ ta=document.createElement('textarea'); ta.value=text; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta); ta.select(); fbCopy=true; return document.execCommand('copy'); }catch(_){ return false; } finally{ fbCopy=false; if(ta){ ta.value=''; ta.remove(); } } }
  let clipDue=false, clipTries=0, clipDeadline=0;   // Löschen war fällig, konnte aber (Hintergrund/kein Fokus) noch nicht ausgeführt werden; clipDeadline = Wanduhr-Frist der Kopie (0 = keine)
  const CLIP_MAX_TRIES=600;          // ~10 min Wiederholung im Vordergrund, dann aufgeben (Android leert spätestens nach 1 h selbst)
  // Gesperrt (auch in der Aegis-Wartestellung, wo settings() schon die eigene Einstellung kennt) gilt immer die Vorgabe — sonst lag bei clipClear 0 eine
  // gesperrt gemachte Kopie ohne Frist, cancelTotp löscht nicht (Release-Audit v1.8 B-2). Entsperrt die eigene Einstellung.
  const clipSecs=()=>(DEK?settings():SETTINGS_DEFAULT).clipClear;
  function armClip(){ if(clipTimer){ clearTimeout(clipTimer); clipTimer=null; } clipOwnedAt=Date.now(); clipDue=false; clipTries=0; const s=clipSecs(); clipDeadline=s>0?clipOwnedAt+s*1000:0; if(s>0) clipTimer=setTimeout(clearClip, s*1000); }
  function clearClip(){
    if(clipTimer){ clearTimeout(clipTimer); clipTimer=null; }
    if(!clipOwnedAt) return; clipDue=true;
    const bg=document.hidden||(typeof document.hasFocus==='function'&&!document.hasFocus());
    if(bg&&!SC){ clipTimer=setTimeout(clearClip,1000); return; }     // Web-API braucht Fokus → vertagen; nativ (Android) darf ohne Fokus schreiben
    if(!bg&&++clipTries>CLIP_MAX_TRIES){ clipOwnedAt=0; clipCopied=false; clipDue=false; clipDeadline=0; return; }   // Versuche nur im Vordergrund zählen (Audit run-1 #2)
    // clipGateSel NICHT hier zurücksetzen: lief ein Löschen, während eine neue Gate-Markierung gemeldet wurde, nähme dessen ok() ihr das Flag — wie Pass B-1
    // für die Frist (Release-Audit v1.8 R2-A1). Gelesen wird es nur mit clipOwnedAt; report setzt es je Meldung frisch, copyText auf false.
    const ok=()=>{ clipOwnedAt=0; clipCopied=false; clipDue=false; clipTries=0; clipDeadline=0; };
    // Desktop: nie fallbackCopy — dessen execCommand('copy') liefe durch den eigenen copy-Listener und kopierte ' ' über die Brücke (Toast, neue Frist);
    // die Hülle fasst ohnehin selbst nach (Querfund Alien Pass Release-Audit v1.19 R2-A1). Nur neu planen.
    const retry=()=>{ if(!DESK&&!bg&&fallbackCopy(' ')) ok(); else clipTimer=setTimeout(clearClip,1000); };
    let p=null; try{ p=SC?SC.clear():(navigator.clipboard&&navigator.clipboard.writeText(' ')); }catch(_){ p=null; }
    if(p&&p.then) p.then(ok,retry); else retry();
  }
  function copyText(text, whatKey){
    if(!text) return toast(tr('copy.empty'));
    const what=tr(whatKey), s=clipSecs(), was=!!DEK;
    // Sofort löschen nur, wenn WÄHREND des Schreibens gesperrt wurde. Gesperrt kopieren (Strg+C einer neuen Passphrase auf dem Einrichtungsbildschirm,
    // nur am Desktop möglich) behält die Kopie mit Frist und Toast — vorher ging sie still verloren (Querfund Alien Pass v1.19 B-4, wie Sachwert-Tresor v3.7 B-1)
    const done=()=>{ if(was&&!DEK){ clipOwnedAt=Date.now(); clearClip(); return; } armClip(); clipCopied=true; clipGateSel=false; toast(s>0?tr('copy.done',{what,s}):tr('copy.doneNoClear',{what})); };
    const web=()=>{ let p=null; try{ p=navigator.clipboard&&navigator.clipboard.writeText(text); }catch(_){ p=null; }
      if(p&&p.then) p.then(done).catch(()=>{ fallbackCopy(text)?done():toast(tr('copy.manual')); });
      else fallbackCopy(text)?done():toast(tr('copy.manual')); };
    // Nativ (Android): als „sensibel“ markiert → keine System-Vorschau des Inhalts (API 33+); Fallback Web-API
    if(SC){ let p=null; try{ p=SC.write({text}); }catch(_){ p=null; } if(p&&p.then){ p.then(done).catch(DESK?()=>toast(tr('copy.manual')):web); return; } }
    if(DESK) return toast(tr('copy.manual'));
    web();
  }

  /* ---------- tabs ---------- */
  const TAB_ACTIVE={trash:'list'};   // Ansichten ohne eigenen Tab-Knopf: welcher Knopf markiert bleibt
  function tab(name){ if(selMode&&name!=='list') selCancel();
    if(name!=='add'&&editing&&!(DESK&&name==='list')) closeEditor();   // Editor verlassen = speichern (Autosave), nie still verwerfen; am Desktop bleibt er neben der Liste offen
    const mark=TAB_ACTIVE[name]||name;
    document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===mark));
    const view=(DESK&&name==='add')?'list':name;   // Desktop (html.desk): der Editor steckt als rechte Spalte in der Listen-Ansicht
    document.querySelectorAll('.tabview').forEach(v=>{ if(DESK&&v.id==='tab-add') return; v.classList.toggle('hidden',v.id!=='tab-'+view); });
    renderDeskPane(); closeMenus();
    if(name==='trash') renderTrash();
    if(name==='list'||view==='list') renderList();
    if(name==='settings') renderSettings();
    if(name==='backup') renderBackupMsg();
  }

  // Desktop: rechte Spalte nur während des Bearbeitens; darunter (< 1000 px) verdeckt der Editor die Liste (Klasse .editing)
  function renderDeskPane(){ if(!DESK) return; const a=$('tab-add'), l=$('tab-list'); if(a) a.classList.toggle('hidden',!editing); if(l) l.classList.toggle('editing',editing); }
  function markSel(){ document.querySelectorAll('#entry-list .entry').forEach(r=>r.classList.toggle('sel',editing&&r.dataset.arg===editId)); }   // Desktop: bearbeitete Zeile markieren

  /* ===== KIT: Auswahlfeld (.combo) — das native <select> bleibt Wertspeicher ===== */
  // Geht die Kategorie-Liste im offenen Dialog zu, schrumpft der zentrierte Dialog und OK rückt unter Finger oder Maus: die Öffnungssperre zählt neu (run-14 e-1/f-3/h-1/h-3).
  // Nur nicht bei einem Klick auf OK/Abbrechen selbst (der gilt) und auf den Hintergrund selbst (eigene Sperre, seine Fläche wächst nur) — die Meldung darüber und die Lücke
  // zwischen umgebrochenen Knöpfen zählen neu; ohne Ereignis = Aufruf aus der App (pickCat, ▾)
  function closeMenus(ev){ const dm=$('dlg-cat-menu'); if(dlgResolve&&dm&&!dm.classList.contains('hidden')){ const t=ev&&ev.target&&ev.target.closest?ev.target:null; if(!ev||!(t&&(t.id==='dlg'||t.closest('#dlg-ok,#dlg-cancel')))) dlgOpenedAt=performance.now(); }
    document.querySelectorAll('.combo-menu').forEach(m=>{ m.classList.add('hidden'); m.replaceChildren(); }); document.querySelectorAll('.sk-menu').forEach(m=>m.classList.add('hidden')); }   // .sk-menu: feste Knöpfe, nur zuklappen
  function comboOpt(label, action, arg, on, selId){ const b=el('button','combo-opt'+(on?' on':''),label); b.type='button'; b.dataset.action=action; b.dataset.arg=arg; if(selId) b.dataset.sel=selId; return b; }
  function syncCombo(id){ const sel=$(id), lab=$('cb-'+id); if(!sel||!lab) return; const o=sel.options[sel.selectedIndex]; lab.textContent=o?o.textContent:''; }
  function syncCombos(){ document.querySelectorAll('.combo-native').forEach(sel=>syncCombo(sel.id)); }
  function toggleCombo(id){ const menu=$('cm-'+id), sel=$(id); if(!menu||!sel) return;
    const wasOpen=!menu.classList.contains('hidden'); closeMenus(); if(wasOpen) return;
    for(const o of sel.options) menu.appendChild(comboOpt(o.textContent,'chooseOpt',o.value,o.value===sel.value,id));
    menu.classList.remove('hidden'); }
  function chooseOpt(value, elx){ const sel=$(elx&&elx.dataset.sel); closeMenus();
    // Guard (Review-Fund Tresor v2.10): nur echte Optionen eines Wertspeichers; gleicher Wert → kein change
    if(!sel||!sel.classList.contains('combo-native')||!Array.from(sel.options).some(o=>o.value===value)||sel.value===value) return;
    sel.value=value; syncCombo(sel.id);
    sel.dispatchEvent(new Event('change',{bubbles:true})); }
  // --- Kategorie: freies Textfeld mit Vorschlägen (Alien Pass v1.5) — zwei feste Ziele (v1.9, wie Alien Pass v1.20): Formular #f-cat/#cat-menu und das
  //     Eingabefeld des Dialogs #dlg-input/#dlg-cat-menu (Mehrfachauswahl „Kategorie…“, nur solange ask() mit input.cats offen ist). Feste Zuordnung statt
  //     Nachschlagen in einem Objekt (kein __proto__-Weg, Muster chooseOpt-Guard); jedes andere Ziel fällt aufs Formular zurück. Nur das Formular meldet
  //     editorChanged (Autosave) — Tippen im Dialog ist keine Änderung an der offenen Notiz. ---
  const cats=()=>[...new Set(live().map(e=>e.cat).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{sensitivity:'base'}));
  function catTarget(id){ if(id==='dlg-input') return dlgInput&&dlgInput.cats?{id,inp:$('dlg-input'),menu:$('dlg-cat-menu')}:null;
    return {id:'f-cat',inp:$('f-cat'),menu:$('cat-menu')}; }
  function renderCatMenu(all,id){ const t=catTarget(id); if(!t||!t.menu||!t.inp) return false; const menu=t.menu, inp=t.inp;
    menu.replaceChildren(); const q=all?'':(inp.value||'').trim().toLowerCase();
    const items=cats().filter(c=>!q||c.toLowerCase().includes(q));
    if(!items.length){ menu.classList.add('hidden'); return false; }
    for(const c of items) menu.appendChild(comboOpt(c,'pickCat',c,c===inp.value.trim(),t.id));
    menu.classList.remove('hidden'); return true; }
  // Tipp ins Feld: schließt und öffnet die Liste im selben Zug — bleibt sie offen, behält die Öffnungssperre ihren Stand (sonst verschluckte Enter danach 400 ms lang)
  function openCatMenu(id){ const a=dlgOpenedAt; closeMenus(); if(renderCatMenu(false,id)) dlgOpenedAt=a; }
  function toggleCatMenu(id){ const t=catTarget(id), wasOpen=!!(t&&t.menu&&!t.menu.classList.contains('hidden'));
    closeMenus(); if(wasOpen) return;
    renderCatMenu(true,id); }   // der Pfeil zeigt ALLE Kategorien, ohne das Getippte zu verwerfen
  function catInput(_v,elx){ const dlg=!!(elx&&elx.id==='dlg-input'); renderCatMenu(false,dlg?'dlg-input':'f-cat'); if(!dlg) editorChanged(); }
  // Im Dialog danach Fokus auf OK: Enter übernimmt, und am Handy klappt die Tastatur nicht wieder über die Knöpfe
  // Formular: ein eigener Schritt im Verlauf (v1.10; ersetzt die Rückgängig-Sperre formProg aus R2c-7/R3c-1)
  // Dialog „Kategorie…“: Fokus auf OK; die Öffnungssperre zählt neu, weil closeMenus() die Liste schließt (run-14 e-1/f-3)
  function pickCat(v,elx){ const t=catTarget(elx&&elx.dataset.sel); if(!t||!t.inp) return; const form=t.id!=='dlg-input'; if(form) histPoint(); t.inp.value=v; closeMenus();
    if(!form) $('dlg-ok').focus(); else { histPoint(); editorChanged(); } }

  /* ---------- Liste ---------- */
  function renderChips(all){
    const box=$('cat-chips'); box.replaceChildren(); const cs=cats(); const hasFav=all.some(e=>e.fav), hasOpen=all.some(hasOpenItem);
    if(!hasFav) favFilter=false; if(!hasOpen) openFilter=false;   // Chip verschwindet → Filter fällt (sonst zeigte die Liste grundlos nichts)
    if(!cs.length&&!hasFav&&!hasOpen){ catFilter=null; return; }
    const hasNone=all.some(e=>!e.cat);
    if(catFilter!==null&&(catFilter===''?!hasNone:!cs.includes(catFilter))) catFilter=null;   // Filter auf verschwundene Kategorie zurücksetzen
    const mk=(label,val,cls,parent)=>{ const b=el('button','chip'+(cls?' '+cls:''),label); if(val===null) b.dataset.action='clearCatFilter'; else { b.dataset.action='setCatFilter'; b.dataset.arg=val; } (parent||box).appendChild(b); return b; };
    mk(tr('chip.all'),null,(catFilter===null&&!favFilter&&!openFilter)?'on':'');
    if(hasFav){ const b=el('button','chip fav sym-star'+(favFilter?' on':''),tr('chip.fav')); b.dataset.action='toggleFavFilter'; box.appendChild(b); }
    if(hasOpen){ const b=el('button','chip open sym-box'+(openFilter?' on':''),tr('chip.open')); b.dataset.action='toggleOpenFilter'; b.title=tr('chip.openTitle'); box.appendChild(b); }
    for(const c of cs){ if(catFilter!==c){ mk(c,c,''); continue; }
      const pair=el('span','chip-pair'); box.appendChild(pair); mk(c,c,'on',pair);   // Chip + Stift als Paar: brechen bei langem Namen gemeinsam um (Gerätetest 25.09.2026)
      const b=el('button','chip edit sym-pen'); b.dataset.action='renameCat'; b.title=tr('chip.rename'); b.setAttribute('aria-label',tr('chip.rename')); pair.appendChild(b); }
    if(hasNone) mk(tr('chip.none'),'',catFilter===''?'on':'');
  }
  /* ---------- Mehrfachauswahl (v1.1 Punkt 8): Knopf „Auswählen“ → Kästchen je Zeile, Leiste unten mit Papierkorb / Kategorie… / Favorit ----------
     Auswahl nur im RAM (selIds). Massenänderungen laufen über bulkEdit (rein) → persist → Auswahlmodus endet; Papierkorb bekommt EIN „Rückgängig“ für alle. */
  function selStart(){ if(!VAULT||selMode) return; if(editing) doneEditor(); selMode=true; selIds=new Set(); document.documentElement.classList.add('selmode'); tab('list'); renderList(); }
  function selCancel(){ if(!selMode) return; selMode=false; selIds=new Set(); document.documentElement.classList.remove('selmode'); hide('sel-bar'); if(VAULT) renderList(); }
  function toggleSel(id){ if(!selMode||!byId(id)) return; if(selIds.has(id)) selIds.delete(id); else selIds.add(id); renderList(); }
  function selAll(){ if(!selMode) return; shownIds.forEach(id=>selIds.add(id)); renderList(); }
  function selNone(){ if(!selMode) return; selIds=new Set(); renderList(); }
  function renderSelBar(){ const bar=$('sel-bar'); if(!bar) return; if(!selMode){ bar.classList.add('hidden'); return; } bar.classList.remove('hidden');
    const n=selIds.size, picked=[...selIds].map(byId).filter(Boolean); $('sel-count').textContent=tr(n===1?'sel.count1':'sel.count',{n});
    ['sel-trash','sel-cat','sel-fav'].forEach(id=>{ $(id).disabled=n===0; }); const allFav=n>0&&picked.every(e=>e.fav); $('sel-fav').textContent=tr(allFav?'sel.unfav':'sel.fav'); starBtn($('sel-fav'),!allFav); $('sel-fav').dataset.arg=allFav?'0':'1'; }
  // Symbole als Maske statt Zeichen (v1.16 fix-sym, Symbolregel 06.12.2026): Favorit-Knopf mit gefülltem Stern = „Favorit“ setzen, Umriss = „Favorit weg“;
  // Avatar in Liste und Papierkorb: Checkliste = Kästchen mit Haken, Skizze = Stift (beide Maske, Typ steht zusätzlich in der Pill), Text = erster Buchstabe
  function starBtn(b,filled){ b.classList.toggle('sym-star',filled); b.classList.toggle('sym-star-o',!filled); }
  function avatar(e,ch){ return e.type==='list'?el('div','av list sym-sel'):e.type==='sketch'?el('div','av sketch sym-pen'):el('div','av'+(e.type==='text'?'':' '+e.type),ch()); }
  function selSnapshot(){ return {ids:new Set(selIds), snap:VAULT.entries.slice()}; }
  // Höchstens MAX_TRASH auf einmal: alle Gewählten bekommen denselben deleted-Stempel, wipeTrash (stabil sortiert) vernichtete bei n > 200 sonst n−200 der
  // GEWÄHLTEN sofort — die Rückfrage sprach von „den ältesten darin“, der Toast meldete n, Rückgängig holte nur 200 (Audit run-2 #3).
  async function selDelete(){ if(!VAULT||!selMode||!selIds.size) return; const n=selIds.size; if(n>MAX_TRASH) return toast(tr('toast.selTooMany',{m:MAX_TRASH}));
    const over=Math.max(0, trash().length+n-MAX_TRASH);
    const yes=await ask(tr(over?'confirm.selDeleteFull':'confirm.selDelete',{n,d:TRASH_DAYS,m:MAX_TRASH,o:over}),{ok:'dlg.toTrash',danger:true}); if(!yes||!VAULT||!selMode) return;
    const {ids,snap}=selSnapshot(); const r=bulkEdit(VAULT.entries, ids, {deleted:true}, nowIso()); if(!r.n) return; VAULT.entries=r.entries; selCancel();
    persist().then(()=>{ if(!VAULT) return; renderList(); toast(tr('toast.selTrashed',{n:r.n}),{action:{label:tr('toast.undo'),fn:()=>undoBulk(ids)},ms:UNDO_MS}); }).catch(e=>{ rollback(snap,r.entries)(e); if(VAULT&&!(e&&e.locked)){ renderList(); toast(tr('err.saveFailed'),{warn:true}); } }); }
  // Rückgängig für alle — mit Deckel: undoBulk holte ohne MAX_ENTRIES-Prüfung zurück, die Datei wuchs über 5000 lebende Notizen und sanitizeEntries
  // wies sie beim nächsten Entsperren an jeder Pforte ab (Audit run-2 #2). Nur so viele zurück, wie Platz ist; der Rest bleibt im Papierkorb.
  function undoBulk(ids){ if(!VAULT) return; const room=MAX_ENTRIES-liveCount(VAULT.entries); if(room<=0) return toast(tr('err.tooMany'));
    const want=[...ids].filter(id=>trashById(id)), pick=want.slice(0,room);
    const snap=VAULT.entries.slice(); const r=bulkEdit(VAULT.entries, pick, {deleted:null}, nowIso()); if(!r.n) return toast(tr('toast.undoGone')); VAULT.entries=r.entries;
    persist().then(()=>{ if(!VAULT) return; renderTrash(); renderList(); toast(want.length>r.n?tr('toast.selRestoredPart',{n:r.n,t:want.length}):tr('toast.selRestored',{n:r.n})); }).catch(rollback(snap,r.entries)); }
  async function selCat(){ if(!VAULT||!selMode||!selIds.size) return; const n=selIds.size, picked=[...selIds].map(byId).filter(Boolean); const common=picked.length&&picked.every(e=>e.cat===picked[0].cat)?picked[0].cat:'';
    const v=await ask(tr('confirm.selCat',{n}),{ok:'dlg.ok',input:{value:common,placeholder:tr('dlg.catPhSel'),max:CAPS.cat,cats:true}}); if(v===null||!VAULT||!selMode) return; const to=line(v,CAPS.cat);
    const {ids,snap}=selSnapshot(); const r=bulkEdit(VAULT.entries, ids, {cat:to}, nowIso()); if(!r.n) return; VAULT.entries=r.entries; selCancel();
    persist().then(()=>{ if(!VAULT) return; renderList(); toast(to?tr(r.n===1?'toast.catRenamed1':'toast.catRenamed',{n:r.n,c:to}):tr(r.n===1?'toast.catCleared1':'toast.catCleared',{n:r.n})); }).catch(e=>{ rollback(snap,r.entries)(e); if(VAULT&&!(e&&e.locked)){ renderList(); toast(tr('err.saveFailed'),{warn:true}); } }); }
  function selFav(on){ if(!VAULT||!selMode||!selIds.size) return; const fav=on!=='0'; const {ids,snap}=selSnapshot(); const r=bulkEdit(VAULT.entries, ids, {fav}, nowIso()); if(!r.n) return; VAULT.entries=r.entries; selCancel();
    persist().then(()=>{ if(!VAULT) return; renderList(); toast(tr(fav?'toast.selFav':'toast.selUnfav',{n:r.n})); }).catch(e=>{ rollback(snap,r.entries)(e); if(VAULT&&!(e&&e.locked)){ renderList(); toast(tr('err.saveFailed'),{warn:true}); } }); }
  // Kategorie umbenennen (v1.1 Punkt 4): Stift-Chip neben der gefilterten Kategorie → Dialog mit Eingabefeld → renameCatEntries (rein) → persist
  async function renameCat(){ if(!VAULT||typeof catFilter!=='string'||!catFilter) return; const from=catFilter, n=VAULT.entries.filter(e=>e.cat===from&&!isWiped(e)).length;
    const v=await ask(tr(n===1?'confirm.renameCat1':'confirm.renameCat',{c:from,n}),{ok:'dlg.rename',input:{value:from,placeholder:tr('dlg.catPh'),max:CAPS.cat}});
    if(v===null||!VAULT||catFilter!==from) return;                 // abgebrochen, gesperrt oder Filter inzwischen gewechselt
    const to=line(v,CAPS.cat); if(to===from) return;
    if(editing) doneEditor(); if(!VAULT) return;                   // offener Editor würde die alte Kategorie zurückschreiben
    const snapshot=VAULT.entries.slice(), r=renameCatEntries(VAULT.entries, from, to, nowIso()); if(!r.n) return;
    VAULT.entries=r.entries; catFilter=to;                         // '' = Chip „Ohne Kategorie“
    persist().then(()=>{ if(!VAULT) return; renderList(); toast(to?tr(r.n===1?'toast.catRenamed1':'toast.catRenamed',{n:r.n,c:to}):tr(r.n===1?'toast.catCleared1':'toast.catCleared',{n:r.n})); })
      .catch(e=>{ rollback(snapshot,r.entries)(e); if(VAULT&&!(e&&e.locked)){ catFilter=from; renderList(); toast(tr('err.saveFailed'),{warn:true}); } }); }
  function setCatFilter(v){ catFilter=typeof v==='string'?v:null; renderList(); }
  function clearCatFilter(){ catFilter=null; favFilter=false; openFilter=false; renderList(); }
  function toggleFavFilter(){ favFilter=!favFilter; renderList(); }
  const hasOpenItem=e=>e.type==='list'&&e.items.some(x=>!x.done);   // Checkliste mit mindestens einem unerledigten Eintrag
  function toggleOpenFilter(){ openFilter=!openFilter; renderList(); }
  // Vorschauzeile: erste Textzeile, die nicht der Titel ist (Titel kann aus der ersten Zeile stammen); Checkliste: Fortschritt + erster offener Eintrag
  function preview(e){
    if(e.hide) return tr('list.hidden');   // „Keine Vorschau“ (v1.1 Punkt 6): nur der Titel steht in der Liste — gegen Mitleser
    if(e.type==='sketch') return e.sk.length?tr(e.sk.length===1?'list.sketch1':'list.sketch',{n:e.sk.length}):tr('list.sketchEmpty');   // v1.14: Symbol + Strichzahl, keine Miniatur (E9)
    if(e.type==='list'){ const n=e.items.length; if(!n) return tr('list.itemsEmpty'); const open=e.items.find(x=>!x.done); return tr('list.progress',{d:n-e.items.filter(x=>!x.done).length,n})+(open?' · '+open.text:''); }
    const lines=e.body.split('\n').map(l=>line(l,120)).filter(Boolean); if(lines.length&&lines[0]===e.title) lines.shift(); return (lines[0]||'').replace(/^#{1,3}\s+|^(?:[-*+]|\d{1,9}[.)])\s+(?:\[[ xX]\]\s+)?/,''); }   // Markdown-Marker der Vorschau abstreifen
  function renderList(){
    if(!VAULT) return;
    search=($('search').value||'').trim().toLowerCase();
    const list=$('entry-list'); list.replaceChildren();
    const all=live().sort((a,b)=>((b.pinned?1:0)-(a.pinned?1:0))||(ts(b.updated)-ts(a.updated)));
    renderChips(all); renderTrashBtn(); renderBioAlert(); renderBackupHint();
    let items=catFilter===null?all:all.filter(e=>e.cat===catFilter); if(favFilter) items=items.filter(e=>e.fav); if(openFilter) items=items.filter(hasOpenItem);   // Filter kombinieren sich
    if(search) items=items.filter(e=>(e.title+'\n'+e.body+'\n'+e.items.map(x=>x.text).join('\n')+'\n'+e.cat).toLowerCase().includes(search));
    shownIds=items.map(e=>e.id); if(selMode){ for(const id of [...selIds]) if(!byId(id)) selIds.delete(id); }   // verschwundene (gelöschte) Notizen fallen aus der Auswahl
    // shownIds VOR dem Leer-Zweig setzen: sonst nahm „Alle“ bei leerer Trefferliste die zuvor gezeigten, jetzt unsichtbaren Zeilen und die Leiste blieb auf der alten Zahl (Audit run-2 #4)
    if(!items.length){ list.appendChild(el('div','empty',all.length?tr('list.noMatch'):tr('list.empty'))); renderSelBar(); return; }
    for(const e of items){
      const row=el('div',(editing&&e.id===editId)?'entry sel':'entry'); row.dataset.action=selMode?'toggleSel':'openEditor'; row.dataset.arg=e.id;
      if(selMode){ const cb=el('label','chk selbox'); const i=el('input'); i.type='checkbox'; i.checked=selIds.has(e.id); i.tabIndex=-1; cb.appendChild(i); row.appendChild(cb); if(selIds.has(e.id)) row.classList.add('picked'); }
      row.appendChild(avatar(e,()=>((e.title||preview(e)).trim()[0]||'·').toUpperCase()));
      const main=el('div','main'); main.appendChild(el('div','t',titleOf(e)));
      main.appendChild(el('div','u',preview(e)));
      // Datum und Pills in EINER Zeile unter der Vorschau — rechts neben dem Titel kürzten sie ihn auf 360 px auf wenige Zeichen
      const meta=el('div','meta'); meta.appendChild(el('span','d',fmtDate(e.updated)));
      if(e.pinned) meta.appendChild(el('span','pill pin',tr('pill.pin')));
      if(e.fav){ const fv=el('span','pill fav sym-star'); fv.setAttribute('role','img'); fv.setAttribute('aria-label',tr('pill.fav')); fv.title=tr('pill.fav'); meta.appendChild(fv); }
      if(e.type!=='text') meta.appendChild(el('span','pill type',tr(e.type==='list'?'pill.list':'pill.sketch')));
      if(e.cat&&catFilter===null) meta.appendChild(el('span','pill cat',e.cat));
      main.appendChild(meta); row.appendChild(main); list.appendChild(row);
    }
    renderSelBar();
    // Dezente Summe am Listenende: nur lebende Notizen (Papierkorb zählt nicht), bei Filter/Suche „n von t“
    list.appendChild(el('div','list-count',items.length===all.length?(all.length===1?tr('list.count1'):tr('list.count',{n:all.length})):tr('list.countOf',{n:items.length,t:all.length})));
  }
  function renderBackupHint(){
    const box=$('backup-hint'); box.replaceChildren(); if(!VAULT||!live().length) return;
    const lb=VAULT.meta.lastBackup; let msg='';
    if(!lb) msg=tr('bk.none');
    else { const days=Math.floor((Date.now()-ts(lb))/86400000); const n=VAULT.entries.filter(e=>ts(e.updated)>ts(lb)).length; if(n>0&&days>=7) msg=tr('bk.stale',{d:days,n}); }
    if(msg){ const w=el('div','warn sym-warn',msg); w.style.marginBottom='12px'; box.appendChild(w); }
  }

  /* ---------- Editor: Notiz / Checkliste, Autosave (Konzept 3: kein Speichern-Knopf) ----------
     Verlassen (Fertig, Tab, Zurück, Hintergrund, Sperre) speichert; beim Tippen zusätzlich nach AUTOSAVE_MS Ruhe.
     Schreiben folgt dem Persist-Muster von Alien Pass: Snapshot, VAULT ändern, persist(), bei Fehler Rollback (nie bei .locked). */
  const AUTOSAVE_MS=1500; let autosaveTimer=null, itemSeq=0, editBase=null;   // editBase: Signatur des Formularstands direkt nach dem Öffnen (Audit run-1 #3/#8)
  function setEntryType(t){ formType=entryType(t); closeMenus(); ENTRY_TYPES.forEach(x=>$('ft-'+x).classList.toggle('on',x===formType)); $('grp-text').classList.toggle('hidden',formType!=='text'); $('grp-list').classList.toggle('hidden',formType!=='list'); $('f-md-wrap').classList.toggle('hidden',formType!=='text'); hide('md-cheat'); renderAddTitle();
    // Skizze (v1.14): Zeichenfläche statt Text; Kopieren/Als Datei gibt es dort nicht (E2), die Markdown-Leiste auch nicht
    const sk=formType==='sketch'; $('grp-sketch').classList.toggle('hidden',!sk); $('ed-copy').classList.toggle('hidden',sk); $('ed-file').classList.toggle('hidden',sk); if(sk){ $('md-seg').classList.add('hidden'); skRenderBar(); skQueue(); } }
  function renderAddTitle(){ const suf=formType==='list'?'List':formType==='sketch'?'Sketch':''; $('add-title').textContent=tr((editId?'add.titleEdit':'add.titleNew')+suf); }
  // Typwechsel per Segment: Inhalt wird umgewandelt (Zeilen ↔ Einträge), nach Rückfrage — nichts geht still verloren
  // Typwechsel mit ausdrücklichen Paaren (v1.14): Text ↔ Liste wandelt um; von und zur Skizze wird nichts übernommen — mit Rückfrage, wenn etwas verloren
  // ginge; der Titel bleibt, ↶ holt den alten Stand zurück. Nach dem await: noch dieselbe offene Notiz im selben Typ?
  async function changeEntryType(t){ t=entryType(t); if(t===formType||!editing) return; const from=formType;
    if(t==='sketch'||from==='sketch'){
      const has=from==='sketch'?skStrokes.length>0:from==='text'?!!$('f-body').value.trim():readItemRows().some(x=>line(x.text,CAPS.item));
      if(has&&!(await ask(tr(from==='sketch'?'confirm.fromSketch':'confirm.toSketch'),{ok:'dlg.convert'}))) return;
      if(!editing||formType!==from) return;
      histPoint();
      if(from==='sketch'){ skStrokes=SK_NONE; skLive=null; skErase=null; }   // laufenden Strich/Radierzug beenden (run-12 b2 H-1: sonst hing ihn skCommit an)
      else { const a=document.activeElement; if(a&&a!==document.body&&a.blur) a.blur(); $('f-body').value=''; clearItemRows(); $('f-md').checked=false; $('md-seg').classList.add('hidden'); setMdMode('edit'); }
      if(t==='list') pushItemRow('',false); }
    else if(t==='list'){ const body=$('f-body').value; if(body.trim()&&!(await ask(tr('confirm.toList',{n:ITEMS_MAX,c:CAPS.item}),{ok:'dlg.convert'}))) return;
      if(!editing||formType!=='text') return;                    // während der Rückfrage gesperrt oder verlassen
      histPoint(); setItemRows(linesToItems($('f-body').value)); if(!itemRows().length) pushItemRow('',false); $('f-body').value=''; $('f-md').checked=false; $('md-seg').classList.add('hidden'); setMdMode('edit'); }
    else { const items=readItemRows(); const body=itemsToBody(items); if(body.length>CAPS.body) return toast(tr('toast.bodyFull',{n:CAPS.body}));   // Liste → Text; sonst kappte sanitizeEntry still (Audit run-1 #6)
      if(items.length&&!(await ask(tr('confirm.toText'),{ok:'dlg.convert'}))) return;
      if(!editing||formType!=='list') return;
      histStep(); $('f-body').value=itemsToBody(readItemRows()); clearItemRows(); }
    setEntryType(t); histPoint(); editorChanged(); renderCounter(); }
  function setMdMode(m){ mdMode=m==='view'?'view':'edit'; const on=mdMode==='view'; $('mm-edit').classList.toggle('on',!on); $('mm-view').classList.toggle('on',on);
    $('f-body').classList.toggle('hidden',on); $('md-view').classList.toggle('hidden',!on); if(on) renderMd($('f-body').value); else $('md-view').replaceChildren(); }
  function mdModeEdit(){ setMdMode('edit'); setTimeout(()=>$('f-body').focus(),50); }
  function mdModeView(){ commitEditor(true); setMdMode('view'); }
  function mdToggle(){ histToggle($('f-md')); const on=$('f-md').checked; $('md-seg').classList.toggle('hidden',!on); setMdMode(on?'view':'edit'); editorChanged(); }
  // Spickzettel: Kärtchen ein-/ausblenden (statischer Text im HTML); „Beispiel einfügen“ nur in eine LEERE Notiz, öffnet dann die Ansicht
  function mdCheat(){ $('md-cheat').classList.toggle('hidden'); }
  function mdExample(){ if(!editing||formType!=='text') return; if($('f-body').value.trim()) return toast(tr('toast.exampleBusy'));
    histPoint(); if(!$('f-title').value.trim()) $('f-title').value=tr('cheat.exampleTitle'); $('f-body').value=tr('cheat.exampleText'); $('f-md').checked=true; $('md-seg').classList.remove('hidden'); setMdMode('view'); hide('md-cheat'); histPoint(); editorChanged(); renderCounter(); }
  // Datum + Uhrzeit (lokal) an den Cursor; in der Ansicht erst zurück ins Textfeld. input-Ereignis → Delegation → editorChanged (Autosave)
  function insertDate(){ if(!editing||formType!=='text') return; if(mdMode==='view') setMdMode('edit'); const ta=$('f-body');
    const s=new Date().toLocaleString(LANG==='de'?'de-DE':'en-GB',{dateStyle:'medium',timeStyle:'short'});
    if(ta.value.length+s.length>CAPS.body) return toast(tr('toast.bodyFull',{n:CAPS.body}));
    histPoint(); ta.setRangeText(s,ta.selectionStart,ta.selectionEnd,'end'); ta.focus(); ta.dispatchEvent(new Event('input',{bubbles:true})); histPoint(); }
  // Markdown-Ansicht: reine Zerlegung (mdParse, Sentinel) → DOM ausschließlich per createElement/textContent; URLs bleiben Text
  function renderMd(text){ const box=$('md-view'); box.replaceChildren();
    const inl=(parent,parts)=>{ for(const p of parts){ if(p.t==='text') parent.appendChild(document.createTextNode(p.s)); else parent.appendChild(el(p.t==='b'?'strong':p.t==='i'?'em':'code',null,p.s)); } };
    for(const b of mdParse(text)){
      if(b.type==='h'){ const h=el('h'+(b.level+1)); inl(h,b.inline); box.appendChild(h); }
      else if(b.type==='p'){ const p=el('p'); inl(p,b.inline); box.appendChild(p); }
      else if(b.type==='hr') box.appendChild(el('hr'));
      else if(b.type==='code'){ const pre=el('pre'); pre.appendChild(el('code',null,b.text)); box.appendChild(pre); }
      else if(b.type==='list'){ const l=el(b.ordered?'ol':'ul'); for(const it of b.items){ const li=el('li',it.check===null?'':(it.check?'chk on':'chk')); if(it.check!==null){ const bx=el('span','box '+(it.check?'sym-sel':'sym-box')); bx.setAttribute('role','img'); bx.setAttribute('aria-label',tr(it.check?'md.boxDone':'md.boxOpen')); li.appendChild(bx); } inl(li,it.inline); l.appendChild(li); } box.appendChild(l); }
    }
    if(!box.childNodes.length) box.appendChild(el('p','muted','')); }
  // Checkliste: leere (auch nur unsichtbare) Zeilen speichert sanitizeItems nicht — nicht mitzählen (Release-Audit v1.9, Hinweis + R2c-5)
  function renderCounter(){ if(formType==='sketch'){ const n=skStrokes.length; $('ed-count').textContent=n?tr(n===1?'ed.strokes1':'ed.strokes',{n}):''; return; }
    if(formType==='list'){ const it=readItemRows().filter(x=>line(x.text,CAPS.item)); $('ed-count').textContent=it.length?tr('ed.items',{d:it.filter(x=>x.done).length,n:it.length}):''; return; }
    const s=$('f-body').value; $('ed-count').textContent=s?tr('ed.count',{c:s.length,w:s.trim()?s.trim().split(/\s+/).length:0}):''; }
  // Checklisten-Zeilen im Formular: Kästchen (Kit) + Textfeld + Entfernen. Seit v1.9 (Wunsch Nutzer 09.10.2026) mehrzeilig: <textarea rows=1>, die Höhe
  // wächst mit dem Text (CSS field-sizing:content, sonst fitItem über scrollHeight). Ein Punkt bleibt EINE Zeile im Datenformat (sanitizeItems → line()):
  // Enter teilt am Cursor (itemEnter), Mehrzeiliges wird zu mehreren Punkten (splitItemPaste) — über paste, beforeinput (Android-Tastaturen ohne
  // Enter-keydown, Zwischenablage-Leiste) und als Netz itemInput.
  const FIELD_SIZING=!!(window.CSS&&CSS.supports&&CSS.supports('field-sizing','content'));
  function fitItem(ta){ if(FIELD_SIZING||!ta) return; ta.style.height='auto'; const h=ta.scrollHeight; ta.style.height=h?(h+ta.offsetHeight-ta.clientHeight)+'px':''; }
  function fitItems(){ if(!FIELD_SIZING) itemRows().forEach(r=>fitItem($(r.dataset.t))); }
  // Breite und Sichtbarkeit (0 → sichtbar); nur bei neuer Breite — die eigene Höhenänderung löste sonst „ResizeObserver loop“-Meldungen aus (Release-Audit v1.9 C-11)
  if(!FIELD_SIZING&&window.ResizeObserver) document.addEventListener('DOMContentLoaded',()=>{ const n=$('f-items'); let w=-1; if(n) new ResizeObserver(es=>{ const x=Math.round(es[es.length-1].contentRect.width); if(x!==w){ w=x; fitItems(); } }).observe(n); });
  function itemRows(){ return Array.from($('f-items').querySelectorAll('.crow')); }
  function pushItemRow(text, done, after){ if(itemRows().length>=ITEMS_MAX) return null; const k=++itemSeq, row=el('div','crow'); row.id='f-i-'+k; row.dataset.t='f-it-'+k; row.dataset.c='f-ic-'+k;
    const lab=el('label','chk'); const cb=el('input'); cb.type='checkbox'; cb.id=row.dataset.c; cb.checked=!!done; cb.dataset.change='itemChanged'; lab.appendChild(cb);
    const ti=el('textarea'); ti.rows=1; ti.id=row.dataset.t; ti.maxLength=CAPS.item; ti.placeholder=tr('ed.itemPh'); ti.autocomplete='off'; ti.setAttribute('autocapitalize','sentences'); ti.spellcheck=false; ti.value=text||''; ti.dataset.input='itemInput'; ti.dataset.enter='itemEnter';
    const del=el('button','btn sm ghost idel sym-x'); del.type='button'; del.dataset.action='removeItemRow'; del.dataset.arg=String(k); del.title=tr('ed.itemDel'); del.setAttribute('aria-label',tr('ed.itemDel'));
    row.append(lab,ti,del); if(after&&after.parentNode===$('f-items')) after.after(row); else $('f-items').appendChild(row); row.classList.toggle('done',!!done); syncItemAdd();
    if(!FIELD_SIZING) requestAnimationFrame(()=>fitItem(ti)); return row; }
  function syncItemAdd(){ $('f-iadd').disabled=itemRows().length>=ITEMS_MAX; }
  function addItemRow(){ histStep(); const row=pushItemRow('',false); if(!row) return toast(tr('err.itemsMax',{n:ITEMS_MAX})); histPoint(); $(row.dataset.t).focus(); }
  // Enter (v1.9: am Cursor teilen, Entscheidung Nutzer 09.10.2026): am Ende → neuer leerer Punkt darunter (wie bisher); mittendrin → der Text rechts vom
  // Cursor wird ein eigener Punkt darunter (mit demselben Haken); ganz vorn → leerer Punkt darüber, der Text bleibt mit seinem Haken. Leerer Punkt: nichts.
  // Jedes Teilen/Einfügen ist ein eigener Schritt im Verlauf (v1.10) — Chromiums Stapel bleibt für Editorfelder gesperrt (siehe Rückgängig/Wiederholen).
  let composing=null, enterAfterComp=null;
  // Hat das Auflösen einen Punkt mit Umbruch geteilt (hängende Komposition), steht der Cursor im letzten Teil — dort teilen (Runde 3 c3-4)
  function itemEnter(a,elx){ const moved=histSettle(); histPoint(); const f=document.activeElement; itemSplit(a,moved&&isItemField(f)?f:elx); histPoint(); }
  function itemSplit(_,elx){ const cur=elx&&elx.closest('.crow'); if(!cur) return; const ta=$(cur.dataset.t), v=ta.value; if(!v.trim()) return;
    if(itemRows().length>=ITEMS_MAX) return toast(tr('err.itemsMax',{n:ITEMS_MAX}));
    const at=ta.selectionEnd, head=v.slice(0,at), tail=v.slice(at);   // am ENDE einer Markierung teilen: Enter löscht nie Text (der Wert wird per Programm gesetzt, Strg+Z holte ihn nicht zurück; Release-Audit v1.9 Runde 1)
    if(!head.trim()){ const row=pushItemRow('',false,cur); if(row) cur.before(row); ta.setSelectionRange(0,0); return; }
    if(!tail.trim()){ const row=pushItemRow('',false,cur); if(row&&document.activeElement===ta) $(row.dataset.t).focus(); return; }
    if(composing===ta){ composing=null; enterAfterComp=null; }   // ta.value beendet eine Komposition ohne compositionend (R2c-2)
    ta.value=head; fitItem(ta); const row=pushItemRow(tail.replace(/^\s+/,''),$(cur.dataset.c).checked,cur); if(!row) return;
    const t=$(row.dataset.t); if(document.activeElement===ta){ t.focus(); t.setSelectionRange(0,0); } editorChanged(); renderCounter(); }
  // net: aus dem Netz (der Umbruch steht schon im Feld) — dann keinen Stand davor festhalten, er trüge den Umbruch im Punkt
  function spreadItem(ta, head, text, tail, net){ const cur=ta.closest('.crow'); if(!cur) return;
    const r=splitItemPaste(head,text,tail,ITEMS_MAX-itemRows().length,CAPS.item,$(cur.dataset.c).checked);
    if(composing===ta){ composing=null; enterAfterComp=null; }   // R2c-2
    if(net!==true) histPoint(); ta.value=r.first; if(r.firstDone!==null){ $(cur.dataset.c).checked=r.firstDone; cur.classList.toggle('done',r.firstDone); }
    let after=cur, last=ta; for(const x of r.rows){ const row=pushItemRow(x.text,x.done,after); if(!row) break; after=row; last=$(row.dataset.t); }
    fitItem(ta); if(document.activeElement===ta){ last.focus(); try{ last.setSelectionRange(r.caret,r.caret); }catch(_){} }   // nicht aus einem anderen Feld wegziehen (R2c-3)
    if(r.cut) toast(tr('err.itemsMax',{n:ITEMS_MAX})); histPoint(); editorChanged(); renderCounter(); }
  const isItemField=n=>!!(n&&n.tagName==='TEXTAREA'&&n.parentNode&&n.parentNode.parentNode===$('f-items'));
  function spreadAtCaret(ta, text){ const v=ta.value; spreadItem(ta,v.slice(0,ta.selectionStart),text,v.slice(ta.selectionEnd)); }
  // Nur Umbrüche (Einfügen von „⏎“, Eingabehilfe) = Enter, statt still verschluckt zu werden (Release-Audit v1.9 C-9)
  function spreadOrEnter(ta, d){ if(/^[\r\n]+$/.test(d)) itemEnter(null,ta); else spreadAtCaret(ta,d); }
  function itemPaste(ev){ const ta=ev.target; if(!isItemField(ta)) return; const d=ev.clipboardData&&ev.clipboardData.getData('text/plain'); if(!d||!/[\r\n]/.test(d)) return;
    ev.preventDefault(); spreadOrEnter(ta,d); }
  // Android-Tastaturen schicken den Umbruch teils ohne Enter-keydown (insertLineBreak/insertParagraph), die Zwischenablage-Leiste von Gboard als insertText.
  // Ablegen ebenso hier (data und Cursor stehen schon am Ablegeort; im Netz hätte maxlength Mehrzeiliges über 500 Zeichen vorher still gekürzt, C-5) —
  // Mehrzeiliges kann nur von außen kommen (Punkte, Titel, Suche sind einzeilig, das Notizfeld ist neben der Checkliste nie sichtbar).
  // Während einer Komposition (IME) nicht teilen: das Netz verschob mitten darin den Fokus, Text kam doppelt (C-3); ein Umbruch wartet aufs Ende (C-4).
  function itemBeforeInput(ev){ const t=ev.inputType;
    // Rückgängig/Wiederholen: Chromiums Stapel gilt fürs ganze Dokument und kennt per Programm gesetzte Werte nicht (v1.9: Zeichensalat nach Teilen/Datum/
    // Kategorie aus der Liste, Text aus Notiz A in Notiz B). Editorfelder nehmen ihn darum NIE — ein historyUndo/historyRedo dort (Kontextmenü, Tastatur-App)
    // läuft über den eigenen Verlauf, aber nur im fokussierten Feld bei geschlossener Hilfe (v1.10, ersetzt die Sperren itemsProg/formProg).
    // Andere Felder (Suche): gesperrt bei offener Rückfrage (R2c-1: sonst änderte es die Notiz HINTER dem modalen Dialog), gesperrt (!DEK; der Stapel überlebt
    // lock(), R3a-4) und wenn der Schritt ein Feld OHNE Fokus träfe (R3c-3, seit v0.1).
    if(t==='historyUndo'||t==='historyRedo'){ const n=ev.target;
      if(isEdField(n)){ ev.preventDefault(); if(n===document.activeElement&&helpClosed()){ if(t==='historyUndo') histUndo(); else histRedo(); } return; }
      if(dlgResolve||!DEK||n!==document.activeElement) ev.preventDefault(); return; }
    const ta=ev.target; if(!isItemField(ta)) return;
    // Chromium beendet eine Komposition mit Umbruch teils ohne compositionend — eine normale Texteingabe ohne isComposing beweist das Ende (R3c-5)
    if(composing===ta&&!ev.isComposing&&t==='insertText') composing=null;
    if(t==='insertLineBreak'||t==='insertParagraph'){ ev.preventDefault(); if(ev.isComposing||composing===ta) enterAfterComp=ta; else itemEnter(null,ta); return; }
    if(ev.isComposing||composing===ta) return;
    if(ev.cancelable&&typeof ev.data==='string'&&/[\r\n]/.test(ev.data)){ ev.preventDefault(); spreadOrEnter(ta,ev.data); } }
  // focusout mit noch offener Komposition (Chromium schickte kein compositionend, R3c-5): auflösen und das Netz einmal laufen lassen
  function itemComposition(ev){ const ta=ev.target; if(!isItemField(ta)) return;
    if(ev.type==='focusout'){ if(composing===ta){ composing=null; enterAfterComp=null; setTimeout(()=>{ if(ta.isConnected) itemInput(null,ta); },0); } return; }
    if(ev.type==='compositionstart'){ composing=ta; return; }
    composing=null; setTimeout(()=>{ if(!ta.isConnected) return; itemInput(null,ta); if(enterAfterComp===ta){ enterAfterComp=null; if(document.activeElement===ta) itemEnter(null,ta); } },0); }   // Klick woandershin beendet die Komposition: dann kein Enter mehr (R2c-3)
  // Netz: ein Umbruch kam an paste/beforeinput vorbei (Ablegen, Eingabehilfe). Eingefügt wurde mindestens vom ersten bis zum letzten Umbruch; nach dem
  // Ablegen markiert Chromium genau das Abgelegte, nach einer Eingabe steht der Cursor dahinter — so bleibt der Text hinter der Stelle tail (vorher lief er
  // als „Eingefügtes“ durch Marker, Platz und Kürzung und ging an der Grenze 200 verloren; Release-Audit v1.9 B-1).
  function itemInput(_v, ta){ if(!ta) return; const v=ta.value, i=v.search(/[\r\n]/);
    if(i>=0&&composing!==ta){ const L=Math.max(v.lastIndexOf('\n'),v.lastIndexOf('\r'))+1, a=Math.min(ta.selectionStart,i), e=Math.max(ta.selectionEnd,L);   // lastIndexOf statt Regex: unter Node quadratisch (C-7)
      if(/^[\r\n]+$/.test(v.slice(a,e))){ ta.value=v.slice(0,a)+v.slice(e); ta.setSelectionRange(a,a); return itemEnter(null,ta); }   // nur ein Umbruch = Enter (R2c-4)
      return spreadItem(ta,v.slice(0,a),v.slice(a,e),v.slice(e),true); }
    fitItem(ta); editorChanged(); }
  function removeItemRow(k){ const r=$('f-i-'+k); if(!r) return; histStep(r); if(!r.isConnected) return; if(composing&&r.contains(composing)){ composing=null; enterAfterComp=null; } r.remove(); syncItemAdd(); histPoint(); editorChanged(); renderCounter(); }   // ✕: ↶ holt den Punkt samt Haken zurück
  function itemChanged(_,elx){ histToggle(elx); const r=elx&&elx.closest('.crow'); if(r) r.classList.toggle('done',elx.checked); editorChanged(); renderCounter(); }
  function clearItemRows(){ $('f-items').replaceChildren(); syncItemAdd(); composing=null; enterAfterComp=null; }
  function setItemRows(items){ clearItemRows(); for(const x of items) pushItemRow(x.text,x.done); }
  function readItemRows(){ return itemRows().map(r=>({text:$(r.dataset.t).value, done:$(r.dataset.c).checked})); }
  function sortDone(){ histStep(); const it=readItemRows(); setItemRows(it.filter(x=>!x.done).concat(it.filter(x=>x.done))); histPoint(); editorChanged(); }
  async function resetDone(){ const rows=itemRows().filter(r=>$(r.dataset.c).checked); if(!rows.length) return; if(!(await ask(tr('confirm.resetDone',{n:rows.length}),{ok:'dlg.remove'}))) return;
    if(!editing||formType!=='list') return;                      // während der Rückfrage gesperrt
    histStep(); itemRows().forEach(r=>{ $(r.dataset.c).checked=false; r.classList.remove('done'); }); histPoint(); editorChanged(); renderCounter(); }
  function relabelItemRows(){ itemRows().forEach(r=>{ $(r.dataset.t).placeholder=tr('ed.itemPh'); const b=r.querySelector('.idel'); b.title=tr('ed.itemDel'); b.setAttribute('aria-label',tr('ed.itemDel')); }); }
  // Beim Öffnen frische Felder (Klone ohne Wert): alte Rückgängig-Schritte zeigen dann ins Leere — sonst holte Strg+Z/Strg+Umschalt+Z Getipptes aus Notiz A
  // in Notiz B, und der Autosave speicherte es (Release-Audit v1.9 R3c-2, seit v0.1). Seit v1.10 nimmt kein Editorfeld mehr Chromiums Stapel — die Klone
  // bleiben als zweite Sicherung. Alle Zugriffe laufen über die ID, die Delegation über data-*. Der Verlauf der vorigen Notiz fällt hier weg.
  // Klone: der deutsche Original-Platzhalter wandert mit (sonst blieb nach EN → Editor → DE der englische stehen, v1.14 Querfund Tresor run-11 a-1),
  // und das abgehängte Original wird vorher geleert (hielt sonst den Notiztext bis zur Speicherbereinigung, Tresor run-11 a-10)
  function resetForm(){ histClear(); skReset(); ['f-title','f-cat','f-body'].forEach(id=>{ const o=$(id), n=o.cloneNode(false); n.value=''; const c=_i18nCache.get(o); if(c) _i18nCache.set(n,c); o.value=''; o.replaceWith(n); }); ['f-fav','f-pinned','f-md','f-hide'].forEach(id=>$(id).checked=false); clearItemRows(); $('md-seg').classList.add('hidden'); hide('md-cheat'); setMdMode('edit'); closeMenus(); err('add-err'); setEntryType('text'); $('ed-count').textContent=''; $('ed-meta').textContent=''; $('ed-del').classList.add('hidden'); }
  function newEntry(t){ if(editing) closeEditor(); editId=null; editBase=null; editing=true; resetForm(); if(t==='list') setEntryType('list'); if(catFilter) $('f-cat').value=catFilter; tab('add'); setTimeout(()=>$(formType==='list'?'f-title':'f-body').focus(),80); if(formType==='list') addItemRow(); histOpen(); }
  // Desktop: Klick auf die Zeile der gerade offenen Notiz lässt sie offen — Neuöffnen löschte ihren Verlauf (Release-Audit v1.10, Beobachtung a)
  function openEditor(id){ const e=byId(id); if(!e) return toast(tr('toast.noEntry')); if(editing&&editId===e.id){ tab('add'); markSel(); return; } if(editing) closeEditor(); editId=e.id; editing=true; resetForm(); setEntryType(e.type);
    $('f-title').value=e.title; $('f-cat').value=e.cat; $('f-fav').checked=e.fav; $('f-pinned').checked=e.pinned; $('f-hide').checked=e.hide;
    if(e.type==='text'){ $('f-body').value=e.body; $('f-md').checked=e.md; $('md-seg').classList.toggle('hidden',!e.md); setMdMode(e.md?'view':'edit'); }
    // Checkliste ohne Punkte (leere Punkte werden nie gespeichert): gleich einen leeren ersten Punkt zeigen wie bei einer neuen — sonst landete Getipptes
    // im Kategoriefeld, Enter tat dort nichts (Gerätetest Desktop 09.10.2026). editBase unten sieht ihn nicht (sanitizeEntry verwirft leere Punkte).
    else if(e.type==='list'){ setItemRows(e.items); if(!itemRows().length) pushItemRow('',false); }
    else { skStrokes=e.sk; skQueue(); }   // Skizze (v1.14)
    $('ed-meta').textContent=tr('ed.meta',{c:fmtDate(e.created),u:fmtDate(e.updated)}); $('ed-del').classList.remove('hidden'); renderCounter(); tab('add'); markSel();
    // Fixpunkt merken: was das Formular unverändert liefert (textarea normalisiert CRLF, Titel aus erster Zeile) — nur echte Änderungen werden geschrieben
    const base=sanitizeEntry(Object.assign({},e,readDraft())); editBase=base?sig(base):null; histOpen(); }
  // Entwurf aus dem Formular; leerer Titel → erste Zeile des Textes (Konzept: Easy-Notes-Bedienung)
  function readDraft(){ const t=formType, body=t==='text'?$('f-body').value:'', items=t==='list'?readItemRows():[];
    let title=line($('f-title').value,CAPS.title); if(!title&&t==='text'){ const first=body.split('\n').map(l=>line(l,CAPS.title)).find(Boolean); title=first||''; }
    return {type:t, title, body, items, sk:t==='sketch'?skStrokes:SK_NONE, cat:$('f-cat').value, fav:$('f-fav').checked, pinned:$('f-pinned').checked, md:t==='text'&&$('f-md').checked, hide:$('f-hide').checked}; }
  const sig=e=>canon({type:e.type,title:e.title,body:e.body,items:e.items,sk:e.sk||SK_NONE,cat:e.cat,fav:e.fav,pinned:e.pinned,md:e.md,hide:e.hide});
  const isBlank=e=>!e.title&&!e.body.trim()&&!e.items.length&&!(e.sk&&e.sk.length);
  function editorChanged(){ if(!editing) return; clearTimeout(autosaveTimer); autosaveTimer=setTimeout(()=>commitEditor(true),AUTOSAVE_MS); renderCounter(); }
  // Schreiben: dirty-Prüfung gegen den gespeicherten Stand, dann Snapshot → VAULT → persist; Rollback bei Fehler (Editor bleibt offen, Toast)
  function commitEditor(stay){
    clearTimeout(autosaveTimer); autosaveTimer=null;
    if(!editing||!VAULT) return Promise.resolve(false);
    const draft=readDraft(); const now=nowIso();
    // Skizze: der Schreiber legt nur ab, was der Sanitizer beim Lesen annimmt, und bleibt unter SK_BYTES (v1.14) — sonst Hinweis, nichts geschrieben
    if(draft.type==='sketch'){ const sk=sanitizeSketch(draft.sk); if(!sk||JSON.stringify(sk).length>SK_BYTES){ toast(tr('sk.invalid')); return Promise.resolve(false); } }
    const idx=editId?VAULT.entries.findIndex(e=>e.id===editId&&!e.deleted):-1, before=idx>=0?VAULT.entries[idx]:null;
    const entry=sanitizeEntry(Object.assign({id:editId||cryptoId(), created:before?before.created:now, updated:now, deleted:null},draft));
    if(!entry) return Promise.resolve(false);
    if(!before&&isBlank(entry)) return Promise.resolve(false);            // leere neue Notiz: nichts anlegen
    // unverändert: updated nicht anheben (sonst gewänne der Stand überall) — nur die Datei nachziehen, falls ein Write scheiterte (fileStale, b2-2)
    if(before&&sig(entry)===sig(before)) return fileStale?persist().then(()=>true,()=>false):Promise.resolve(false);
    // unverändert gegenüber dem Öffnen (fremder Stand mit CRLF/leerem Titel, Import währenddessen) — nicht zurückschreiben
    if(editBase&&sig(entry)===editBase) return fileStale?persist().then(()=>true,()=>false):Promise.resolve(false);
    if(editId&&idx<0){ toast(tr('toast.noEntry')); return Promise.resolve(false); }   // inzwischen gelöscht (nur per Import möglich): nie mit derselben ID neu anlegen
    if(idx<0&&liveCount(VAULT.entries)>=MAX_ENTRIES){ err('add-err',tr('err.tooMany')); return Promise.resolve(false); }
    const snapshot=VAULT.entries.slice(), wasNew=!before;
    const next = idx>=0 ? VAULT.entries.map((x,i)=>i===idx?entry:x) : VAULT.entries.concat([entry]);   // neues Array: persist erkennt den zweiten Schreiber (Audit run-1 #2)
    // editBase SYNCHRON nachziehen (Release-Audit v1.10 B-1): erst im .then galt während des Writes noch der Öffnungsstand — ↶ genau dorthin, dann Fertig/
    // Sperren, und dieser Commit wurde übersprungen, die Datei behielt den zurückgenommenen Stand. Bei echtem Rollback zurück auf den vorigen Wert.
    VAULT.entries=next; const prevBase=editBase; editBase=sig(entry);
    if(wasNew){ editId=entry.id; renderAddTitle(); $('ed-del').classList.remove('hidden'); }
    return persist().then(()=>{ if(stay&&editing&&editId===entry.id){ $('ed-meta').textContent=tr('ed.meta',{c:fmtDate(entry.created),u:fmtDate(entry.updated)}); if(DESK){ renderList(); } } return true; })
      .catch(e=>{ rollback(snapshot,next)(e); if(VAULT&&VAULT.entries===snapshot&&editing&&editId===entry.id&&editBase===sig(entry)) editBase=prevBase; if(!(e&&e.locked)&&wasNew&&editing&&editId===entry.id&&!(VAULT&&VAULT.entries.some(x=>x.id===entry.id))){ editId=null; renderAddTitle(); $('ed-del').classList.add('hidden'); } return false; });   // editId===entry.id: nur die eigene Notiz zurücksetzen (Audit run-1 #4); und nur, wenn sie nach dem Rollback wirklich fehlt — sonst legte der nächste Commit sie doppelt an (Release-Audit v1.10 b2-1)
  }
  // Editor verlassen: speichern, dann Formular leeren. Eine leere neue Notiz wird verworfen (mit Hinweis).
  function closeEditor(){ if(!editing) return; const blankNew=!editId&&isBlank(readDraft()); commitEditor(false); editing=false; editId=null; editBase=null; resetForm(); renderDeskPane(); markSel(); if(blankNew) toast(tr('toast.discarded')); }
  function doneEditor(){ closeEditor(); tab('list'); }

  /* ---------- Rückgängig/Wiederholen (v1.10, Wunsch Nutzer 09.10.2026): eigener Verlauf je geöffneter Notiz ----------
     Stände des Formulars (Typ, Titel, Kategorie, Text, Punkte samt Haken, Schalter) nur im RAM: Öffnen beginnt ihn (histOpen), Schließen, Öffnen einer
     anderen Notiz und Sperren löschen ihn (resetForm/clearRendered → histClear). Ein Schritt (Entscheidung Nutzer 09.10.2026): Tippen bis HIST_PAUSE_MS
     Pause, Feldwechsel, versetzter Cursor oder überschriebene Markierung, Enter im Notiztext; jede andere Änderung für sich (✕, Enter-Teilen, Einfügen/
     Ausschneiden/Ablegen, Haken, Sortieren, Haken zurücksetzen, Typwechsel, Datum, Beispiel, Kategorie aus der Liste, Schalter). Höchstens HIST_MAX Schritte
     und HIST_CHARS Zeichen, die ältesten fallen. Knöpfe ↶/↷ in der mitlaufenden Kopfzeile (nehmen den Fokus nicht, am Handy bleibt die Tastatur offen);
     Strg+Z / Strg+Umschalt+Z / Strg+Y auf allen Geräten (histKey), solange der Fokus im Editor liegt oder nirgends.
     Chromiums eigener Stapel bleibt für Editorfelder gesperrt (itemBeforeInput). Wiederhergestellt wird mit Cursor an der geänderten Stelle, NIE mit
     Markierung (X11: eine Markierung läge in PRIMARY), und nur, wenn der Fokus schon im Editor lag. */
  const HIST_MAX=50, HIST_CHARS=2000000, HIST_PAUSE_MS=1000;
  // sk (v1.14): Striche der Skizze — unveränderliche Arrays, Vergleich per ===; Text und Liste tragen immer dasselbe SK_NONE
  const HIST_KEYS=['type','title','cat','body','md','fav','pinned','hide','sk'], HIST_OWN=['insertFromPaste','insertFromPasteAsQuotation','insertFromDrop','insertFromYank','insertReplacementText','deleteByCut'];
  // hist={stack,i,dirty}: stack[i] = zuletzt festgehaltener Stand, dirty = seither getippt. histAt = Feld und Cursor nach der letzten Eingabe.
  // histOwn: die laufende Eingabe (Einfügen …) wird gleich danach ein eigener Schritt. histDrag: ein deleteByDrag wartet auf sein insertFromDrop (Verschieben).
  let hist=null, histTimer=null, histAt=null, histOwn=false, histDrag=false;
  const isEdField=n=>!!n&&(n===$('f-title')||n===$('f-cat')||n===$('f-body')||isItemField(n));
  const helpClosed=()=>{ const h=$('help-overlay'); return !h||h.classList.contains('hidden'); };
  function formState(){ return {type:formType, title:$('f-title').value, cat:$('f-cat').value, body:$('f-body').value, items:readItemRows(), sk:formType==='sketch'?skStrokes:SK_NONE,
    md:$('f-md').checked, fav:$('f-fav').checked, pinned:$('f-pinned').checked, hide:$('f-hide').checked}; }
  const stateEq=(a,b)=>HIST_KEYS.every(k=>a[k]===b[k])&&a.items.length===b.items.length&&a.items.every((x,i)=>x.text===b.items[i].text&&x.done===b.items[i].done);
  // Zeichen des Verlaufs; ein Text oder Punkt (gleiche Stelle), der dem vorigen Stand gleicht, ist derselbe String (histPoint) und zählt einmal (c-9/B-5)
  // Striche: nur die gegenüber dem vorigen Stand neuen zählen (geteilt wie gleiche Texte), je Koordinate etwa vier Zeichen
  const histSize=st=>st.reduce((n,s,i)=>{ const p=i?st[i-1]:null; let m=s.title.length+s.cat.length+(p&&s.body===p.body?0:s.body.length)
    +s.items.reduce((a,x,k)=>a+(p&&p.items[k]&&p.items[k].text===x.text?0:x.text.length),0);
    if(s.sk.length&&!(p&&s.sk===p.sk)){ const old=new Set(p?p.sk:SK_NONE); for(const x of s.sk) if(!old.has(x)) m+=x.length*4; }
    return n+m; },0);
  function histClear(){ clearTimeout(histTimer); histTimer=null; hist=null; histAt=null; histOwn=false; histDrag=false; renderHist(); }
  function histOpen(){ histClear(); if(!editing) return; hist={stack:[formState()], i:0, dirty:false}; renderHist(); }
  // Stand festhalten, wenn er vom letzten abweicht: die ↷-Seite fällt weg, über den Deckeln die ältesten Stände
  // Nie ein Stand mit Umbruch IM Punkt (hängende Komposition mit Umbruch, Release-Audit v1.10 c-5/B-2): er bleibt ungesichert, das Netz teilt ihn auf
  // und hält das Ergebnis fest (spreadItem); ↶/↷/Haken lösen ihn vorher auf (histSettle)
  function histPoint(s){ if(!hist) return; clearTimeout(histTimer); histTimer=null; const h=hist, cur=h.stack[h.i]; s=s||formState();
    if(s.items.some(x=>/[\r\n]/.test(x.text))){ h.dirty=true; renderHist(); return; }
    h.dirty=false;
    if(!stateEq(s,cur)){
      if(s.body===cur.body) s.body=cur.body;
      s.items.forEach((x,k)=>{ const o=cur.items[k]; if(o&&o.text===x.text) x.text=o.text; });
      h.stack.length=h.i+1; h.stack.push(s); h.i++;
      while(h.stack.length>HIST_MAX+1||(h.stack.length>2&&histSize(h.stack)>HIST_CHARS)){ h.stack.shift(); h.i--; } }
    renderHist(); }
  // Haken/Schalter: das change-Ereignis kommt NACH dem Umschalten — der Stand davor ist der jetzige mit diesem einen Wert zurückgedreht
  // Lag eine Komposition mit Umbruch an, hält das Auflösen (histSettle → spreadItem) den Haken schon mit fest — dann bleibt es bei diesem einen Schritt
  function histToggle(elx){ if(!hist||!elx) return; histSettle(); const now=formState(), pre=Object.assign({},now), r=elx.closest('.crow');
    if(!hist.dirty&&stateEq(now,hist.stack[hist.i])) return;
    if(r){ const i=itemRows().indexOf(r); if(i<0) return; pre.items=now.items.map((x,k)=>k===i?{text:x.text,done:!x.done}:x); }
    else { const k={'f-fav':'fav','f-pinned':'pinned','f-hide':'hide','f-md':'md'}[elx.id]; if(!k) return; pre[k]=!now[k]; }
    histPoint(pre); histPoint(now); }
  function optChanged(_,elx){ histToggle(elx); editorChanged(); }
  // vor jeder Eingabe in ein Editorfeld (läuft NACH itemBeforeInput; was dort abgefangen wird, hält seinen Schritt selbst fest): neuer Schritt bei
  // Feldwechsel, versetztem Cursor, überschriebener Markierung, Enter im Notiztext und bei Einfügen/Ausschneiden/Ablegen (dann auch gleich danach).
  // In einer Komposition (IME) zählt hier nur der Feldwechsel — dort wandert der Cursor mit dem gesetzten Wort; Cursor und Markierung prüft histCompStart.
  // Mehrere Zeichen auf einmal ohne Komposition (Zwischenablage-Leiste der Tastatur, Spracheingabe) gelten als Einfügen (c-8).
  function histBefore(ev){ const n=ev.target, t=ev.inputType||''; if(ev.defaultPrevented||!hist||!editing||!isEdField(n)) return;
    // Verschieben per Ziehen = EIN Schritt (c-7/B-4): deleteByDrag hält den Stand davor fest, das folgende insertFromDrop (auch in einem anderen Feld) nur den danach
    if(t==='deleteByDrag'){ histPoint(); histDrag=true; histOwn=false; return; }
    if(t==='insertFromDrop'&&histDrag){ histDrag=false; histOwn=true; return; }
    histDrag=false;
    const comp=ev.isComposing||t==='insertCompositionText'||t==='deleteCompositionText'||t==='insertFromComposition';
    const own=HIST_OWN.includes(t)||(t==='insertText'&&!comp&&typeof ev.data==='string'&&ev.data.length>1&&multiGrapheme(ev.data));
    const moved=!histAt||histAt.el!==n||(!comp&&(n.selectionStart!==n.selectionEnd||n.selectionStart!==histAt.pos));
    if(own||moved||(n===$('f-body')&&(t==='insertLineBreak'||t==='insertParagraph'))) histPoint();
    histOwn=own; }
  // nach jeder Eingabe in ein Editorfeld (nach der Delegation): Pause-Zeitgeber neu starten
  function histInput(ev){ const n=ev.target; if(!hist||!editing||!isEdField(n)) return; histAt={el:n, pos:n.selectionEnd};
    if(histOwn){ histOwn=false; histPoint(); return; }
    // nichts geändert (z. B. Komposition setzt dasselbe Wort neu): nicht „getippt“ — sonst wäre ↷ bis zur Pause gesperrt (c2-6)
    if(!hist.dirty&&stateEq(formState(),hist.stack[hist.i])){ renderHist(); return; }
    hist.dirty=true; clearTimeout(histTimer); histTimer=setTimeout(()=>{ histTimer=null; histPoint(); },HIST_PAUSE_MS); renderHist(); }
  // Beginn einer Komposition (am Handy fast jede Eingabe): versetzter Cursor oder Markierung = neuer Schritt — hier steht der Text noch unverändert (c-6/B-3)
  function histCompStart(ev){ const n=ev.target; if(!hist||!editing||!isEdField(n)) return;
    if(!histAt||histAt.el!==n||n.selectionStart!==n.selectionEnd||n.selectionStart!==histAt.pos) histPoint(); }
  function histDragEnd(){ histDrag=false; }
  // mehr als ein Schriftzeichen? Grapheme, nicht Codepunkte — ein Emoji mit Hautton, Flagge oder ZWJ ist EIN Zeichen und wird kein eigener Schritt (c2-5)
  let SEG=null;
  function multiGrapheme(x){ try{ if(!SEG&&window.Intl&&Intl.Segmenter) SEG=new Intl.Segmenter(); if(SEG){ let k=0; for(const _ of SEG.segment(x)) if(++k>1) return true; return false; } }catch(_){} return [...x].length>1; }
  // Punkte mit Umbruch (hängende Komposition — auch schon nach focusout, dessen Netz erst im nächsten Task läuft) erst über das Netz auflösen, sonst käme ein
  // Stand mit Umbruch im Punkt in den Verlauf bzw. verschmölze die folgende Aktion mit ihm (c-5/B-2, Runde 2 b2-3). histStep = auflösen + Stand davor.
  // skip: der Punkt, den die Aktion gleich entfernt, bleibt ganz (✕ löschte sonst nur den ersten Teil, Runde 3 c3-3); Rückgabe: es wurde aufgeteilt
  function histSettle(skip){ let moved=false; for(const r of itemRows()){ if(r===skip) continue; const ta=$(r.dataset.t); if(ta&&ta.isConnected&&/[\r\n]/.test(ta.value)){ if(composing===ta){ composing=null; enterAfterComp=null; } itemInput(null,ta); moved=true; } } return moved; }
  function histStep(skip){ histSettle(skip); histPoint(); }
  const histReady=()=>!!(hist&&editing&&VAULT&&DEK&&!dlgResolve);
  function histUndo(){ if(!histReady()) return; histSettle(); histPoint(); const h=hist; if(h.i<1) return; h.i--; histApply(h.stack[h.i]); }
  function histRedo(){ if(!histReady()) return; histSettle(); histPoint(); const h=hist; if(h.i>=h.stack.length-1) return; h.i++; histApply(h.stack[h.i]); }
  // Strg+Z / Strg+Umschalt+Z / Strg+Y: Fokus im Editor oder nirgends, keine Rückfrage, Hilfe zu — sonst Chromium mit den Sperren in itemBeforeInput
  function histKey(ev){ if(!ev.ctrlKey||ev.altKey||ev.metaKey) return false; const k=(ev.key||'').toLowerCase();
    const undo=k==='z'&&!ev.shiftKey, redo=(k==='z'&&ev.shiftKey)||(k==='y'&&!ev.shiftKey); if(!undo&&!redo) return false;
    if(!histReady()||!helpClosed()) return false;
    const a=document.activeElement; if(a&&a!==document.body&&!$('tab-add').contains(a)) return false;
    if(undo) histUndo(); else histRedo(); return true; }
  // Stand ins Formular: Werte nur bei Abweichung setzen (sonst springt der Cursor), Checklisten-Zeilen nach Position angleichen — das fokussierte Feld bleibt
  // stehen, am Handy klappt die Tastatur nicht zu. Eine Komposition endet nur, wo ihr Feld überschrieben oder entfernt wird (sonst fielen C-3/C-4 aus, c-4).
  function histApply(s){ const prev=formState(), a=document.activeElement, wasIn=isEdField(a);
    closeMenus();
    if(s.type!==formType) setEntryType(s.type);
    const put=(id,v)=>{ const n=$(id); if(n.value!==v) n.value=v; };
    put('f-title',s.title); put('f-cat',s.cat); put('f-body',s.body);
    $('f-md').checked=s.md; $('f-fav').checked=s.fav; $('f-pinned').checked=s.pinned; $('f-hide').checked=s.hide;
    if(s.type==='list'){ const rows=itemRows();
      s.items.forEach((x,i)=>{ const r=rows[i]; if(!r){ pushItemRow(x.text,x.done); return; } const ta=$(r.dataset.t);
        if(ta.value!==x.text){ if(composing===ta){ composing=null; enterAfterComp=null; } ta.value=x.text; } $(r.dataset.c).checked=x.done; r.classList.toggle('done',x.done); });
      rows.slice(s.items.length).forEach(r=>r.remove()); if(composing&&!composing.isConnected){ composing=null; enterAfterComp=null; } syncItemAdd(); fitItems(); }
    else clearItemRows();
    skApply(s);   // Skizze (v1.14): Striche des Stands, sonst leer
    const mdOn=s.type==='text'&&s.md; $('md-seg').classList.toggle('hidden',!mdOn);
    // Markdown wieder an: in die Ansicht — außer der Fokus liegt im Text (sonst fiele er auf body und Getipptes ginge ins Leere; Runde 2 a2-4)
    // … ebenso, wenn der Fokus in einem Punkt lag, den der Rückweg zum Text entfernt hat (Runde 3 a3-2)
    if(!mdOn) setMdMode('edit'); else if(!(prev.type==='text'&&prev.md)) setMdMode(a===$('f-body')||(wasIn&&!a.isConnected)?'edit':'view'); else if(mdMode==='view') renderMd(s.body);
    // Lag der Fokus nicht in einem Editorfeld, nur hinrollen — ohne Cursor und ohne Fokus (am Handy klappte sonst die Tastatur auf; Runde 3 c3-5)
    histAt=null; histCaret(prev,s,wasIn);
    editorChanged(); renderCounter(); renderHist(); }
  // Cursor ans Ende des geänderten Bereichs im ersten geänderten Textfeld (gemeinsamer Anfang und gemeinsames Ende weg) — ohne Markierung
  function histCaret(a,b,focus){ let n=null, x='', y='';
    if(a.title!==b.title){ n=$('f-title'); x=a.title; y=b.title; }
    else if(a.cat!==b.cat){ n=$('f-cat'); x=a.cat; y=b.cat; }
    else if(b.type==='text'&&a.body!==b.body){ if(mdMode!=='view'){ n=$('f-body'); x=a.body; y=b.body; } }
    else if(b.type==='list'&&b.items.length){ let i=b.items.findIndex((it,k)=>!a.items[k]||a.items[k].text!==it.text);
      if(i<0&&a.items.length>b.items.length) i=b.items.length-1;
      if(i>=0){ const r=itemRows()[i]; n=r?$(r.dataset.t):null; x=a.items[i]?a.items[i].text:''; y=b.items[i].text; } }
    if(!n) return;
    let p=0; const m=Math.min(x.length,y.length); while(p<m&&x[p]===y[p]) p++;
    let q=0; while(q<m-p&&x[x.length-1-q]===y[y.length-1-q]) q++;
    // Cursor ERST setzen, dann fokussieren: focus() holte sonst kurz die alte Markierung des Felds zurück, Chromium legte sie ungemeldet in PRIMARY (a-1).
    // Ein schon fokussiertes Feld nicht neu fokussieren (blur+focus ließe am Handy die Tastatur zuklappen) — revealCaret rollt die Stelle ins Bild (c-1).
    const c=y.length-q; try{ if(focus){ n.setSelectionRange(c,c); if(document.activeElement!==n) n.focus({preventScroll:true}); } revealCaret(n,c); }catch(_){} }
  // Stelle c sichtbar machen (c-1; Release-Audit v1.10 Runde 2 c2-1/-2/-3/-7, a2-3): Zeile über einen unsichtbaren Spiegel des Felds messen — gleiche Breite und
  // Schrift, Zeilenhöhe als Verhältnis zur Schriftgröße wie im Feld (als gerundeter px-Wert driftete der Spiegel in langen Notizen um Zeilen), hinter c der Rest
  // des Worts (bricht an einer weichen Umbruchstelle mit um). Mehrzeiliges Feld senkrecht mit zwei Zeilen Rand, einzeiliges (Titel, Kategorie) waagrecht
  // nachrollen, dann Desktop-Spalte und Seite: sichtbar ist der Schnitt aus Spalte und Fenster unter der Kopfzeile, was die Spalte nicht mehr rollen kann,
  // rollt die Seite (die Spalte ragt bei oben stehender Seite unter den Fensterrand). Der Spiegel lebt nur in diesem Aufruf, auch bei einer Ausnahme (finally).
  const RTL_CH=/[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
  function revealCaret(n,c){ const cs=getComputedStyle(n), num=k=>parseFloat(cs[k])||0, fs=num('fontSize')||16, lr=parseFloat(cs.lineHeight)/fs;
    const mirror=(tag,st,fill)=>{ const d=document.createElement(tag);
      ['fontFamily','fontSize','fontWeight','fontStyle','letterSpacing','textTransform','wordSpacing','tabSize','wordBreak','overflowWrap'].forEach(k=>{ d.style[k]=cs[k]; });
      Object.assign(d.style,{position:'absolute',visibility:'hidden',left:'-99999px',top:'0',border:'0',lineHeight:isFinite(lr)&&lr>0?String(lr):cs.lineHeight},st);
      document.body.appendChild(d); try{ return fill(d); } finally{ d.remove(); } };
    let y, h;
    if(n.tagName==='TEXTAREA'){
      [y,h]=mirror('div',{whiteSpace:'pre-wrap',boxSizing:'content-box',paddingTop:cs.paddingTop,paddingLeft:cs.paddingLeft,paddingRight:cs.paddingRight,width:Math.max(0,n.clientWidth-num('paddingLeft')-num('paddingRight'))+'px'},d=>{
        const m=document.createElement('span'); d.textContent=n.value.slice(0,c); m.textContent=(n.value.slice(c).match(/^[^\s]{1,80}/)||['​'])[0]; d.appendChild(m);
        const r0=m.getClientRects()[0]; return [m.offsetTop,(r0&&r0.height)||(isFinite(lr)&&lr>0?lr*fs:fs*1.3)]; });
      if(y-h<n.scrollTop) n.scrollTop=Math.max(0,y-2*h); else if(y+2*h>n.scrollTop+n.clientHeight) n.scrollTop=y+3*h-n.clientHeight;
      y=n.getBoundingClientRect().top+num('borderTopWidth')+y-n.scrollTop; }
    // waagrecht nur bei Text ohne Gegenrichtung: bei Hebräisch/Arabisch stimmt die Breite des logischen Anfangs nicht mit der Lage auf dem Bildschirm (Runde 3 c3-2)
    else { if(!RTL_CH.test(n.value)){ const x=mirror('span',{whiteSpace:'pre'},d=>{ d.textContent=n.value.slice(0,c); return d.getBoundingClientRect().width; }), w=n.clientWidth-num('paddingLeft')-num('paddingRight');
      if(x<n.scrollLeft) n.scrollLeft=Math.max(0,x-w/3); else if(x>n.scrollLeft+w-2) n.scrollLeft=x-w+w/3; }
      y=n.getBoundingClientRect().top; h=n.offsetHeight; }
    // Innenabstand und Rahmen mit sichtbar machen (ein Punkt soll ganz unter der Kopfzeile stehen, nicht nur seine Textzeile)
    const pt=n.tagName==='TEXTAREA'?num('paddingTop')+num('borderTopWidth'):0, pb=n.tagName==='TEXTAREA'?num('paddingBottom')+num('borderBottomWidth'):0;
    const box=$('tab-add'), head=box&&box.querySelector('.ed-head'), inner=box&&/auto|scroll/.test(getComputedStyle(box).overflowY)&&box.scrollHeight>box.clientHeight?box:null;
    const vv=window.visualViewport, winB=(vv?vv.height:innerHeight)-8, br=inner?inner.getBoundingClientRect():null;
    const top=(br?Math.max(br.top,0):0)+(head?head.getBoundingClientRect().height:0)+8, bot=br?Math.min(br.bottom,winB):winB;
    const dy=y-pt<top?y-pt-top:(y+h+pb>bot?y+h+pb-bot:0), h0=head?head.getBoundingClientRect().top:0;
    if(dy){ if(inner){ const s0=inner.scrollTop; inner.scrollTop+=dy; const rest=dy-(inner.scrollTop-s0); if(rest) window.scrollBy(0,rest); } else window.scrollBy(0,dy); }
    // Hat das Rollen die (noch nicht angeheftete) Kopfzeile verschoben, träfe ein schnelles zweites Tippen auf ↶/↷ etwas anderes (✕ eines Punkts) — kurz verschlucken
    if(head&&Math.abs(head.getBoundingClientRect().top-h0)>2) histTapUntil=performance.now()+HIST_TAP_MS; }
  // Runde 3 a3-1: Tipps außerhalb der Kopfzeile kurz nach so einem Rollen verwerfen (pointerdown/mousedown/click, Capture)
  const HIST_TAP_MS=600; let histTapUntil=0;
  function histTapGuard(ev){ if(!histTapUntil) return; if(performance.now()>histTapUntil){ histTapUntil=0; return; } const t=ev.target; if(t&&t.closest&&t.closest('.ed-head')) return; ev.preventDefault(); ev.stopPropagation(); }
  // Ein per Tastatur fokussierter Knopf wird am Anschlag nur aria-gesperrt (bleibt fokussiert, Klick ist ohnehin wirkungslos): `disabled` gäbe den Fokus an body
  // ab (Runde 2 a2-4), eine Weitergabe an den anderen Knopf ließ ein Enter zu viel wiederherstellen und gehaltenes Enter pendeln (Runde 3 c3-1)
  function renderHist(){ const u=$('ed-undo'), r=$('ed-redo'); if(!u||!r) return; const h=hist;
    const set=(b,off)=>{ if(off&&b===document.activeElement){ b.disabled=false; b.setAttribute('aria-disabled','true'); } else { b.disabled=off; b.removeAttribute('aria-disabled'); } };
    set(u,!(h&&(h.i>0||h.dirty))); set(r,!(h&&!h.dirty&&h.i<h.stack.length-1));
    u.title=tr('ed.undo'); u.setAttribute('aria-label',tr('ed.undo')); r.title=tr('ed.redo'); r.setAttribute('aria-label',tr('ed.redo')); }
  /* ---------- Skizze (v1.14): Zeichenfläche ----------
     Stand = skStrokes (unveränderlich: jede Änderung erzeugt ein neues Array, die Striche werden geteilt — der Verlauf vergleicht per ===). Gezeichnet wird
     NUR über die Canvas-API (kein innerHTML, kein createElementNS). Eingabe per Pointer Events, Maus, Finger und Stift gleich: ein Finger zeichnet, ein zweiter
     bricht den laufenden Strich ab (Rest gesperrt, bis alle oben sind), Finger während Stiftbenutzung zählen nicht (keine Größen-Erkennung, siehe skPointerDown).
     pointerdown nimmt dem Textfeld den Fokus (Strg+Z geht an histKey, am Handy klappt die Tastatur zu) und verhindert per preventDefault, dass ein Ziehen
     eine Textmarkierung beginnt (am Desktop läge sie in PRIMARY) — nur bei der Haupttaste, der Mittelklick bleibt unberührt. Grenzen der Bedienung = Grenzen
     des Sanitizers: der Schreiber erzeugt nie, was sanitizeSketch abweist. Sperren/Schließen: skReset leert Fläche, Puffer (width 0), Live-Strich,
     Radier- und Zeiger-Zustand, gibt die Zeiger frei und bricht einen ausstehenden Zeichen-Rahmen ab. */
  const SK_ERASE_TOL=12, SK_GRID_KEY='ai-notes-grid';
  let skStrokes=SK_NONE, skTool=0, skW=1, skDashOn=0, skCol=0, skErasing=false, skLive=null, skErase=null, skBlocked=false, skPen=false, skRaf=0, skGen=0;
  const skDown=new Set();
  let skGrid=(()=>{ try{ const v=Number(localStorage.getItem(SK_GRID_KEY)); return [0,1,2].includes(v)?v:0; }catch(_){ return 0; } })();   // 0 aus, 1 Gitter, 2 Gitter + Einrasten
  const skCv=()=>$('sk-canvas');
  const skTotal=a=>a.reduce((n,s)=>n+(s.length-4)/2,0);
  const skReady=()=>!!(VAULT&&DEK&&editing&&formType==='sketch'&&!dlgResolve);
  function skColors(){ const cs=getComputedStyle(document.documentElement), v=n=>(cs.getPropertyValue(n)||'').trim(); return [v('--neon')||'#00ffcc', v('--yellow')||'#ffcc44', v('--red')||'#ff4466', '#ffffff']; }
  // Puffer an die angezeigte Größe anpassen (devicePixelRatio) — nur bei offener Skizze in einer entsperrten Sitzung, sonst bleibt er leer (width 0)
  function skFit(){ const c=skCv(); if(!c||!VAULT||!editing||formType!=='sketch') return false; const r=c.getBoundingClientRect(); if(!r.width||!r.height) return false;
    const dpr=Math.min(3,window.devicePixelRatio||1), w=Math.round(r.width*dpr), h=Math.round(r.height*dpr); if(c.width!==w||c.height!==h){ c.width=w; c.height=h; } return true; }
  // Ein Strich: f = Pixel je logischer Einheit. Freihand geglättet (Mittelpunkt-Kurven), ein Punkt = Tupfer; Pfeilspitze durchgezogen, proportional zur Stärke
  function skStroke(ctx,s,f,cols){ const k=s[0], lw=SK_WIDTH[s[1]]*f, P=i=>s[i]*f;
    ctx.strokeStyle=ctx.fillStyle=cols[s[3]]; ctx.lineWidth=lw; ctx.lineCap='round'; ctx.lineJoin='round'; ctx.setLineDash(s[2]?[lw*2.5,lw*2.2]:[]); ctx.beginPath();
    if(k===0){ const n=(s.length-4)/2; if(n===1){ ctx.setLineDash([]); ctx.arc(P(4),P(5),lw/2,0,2*Math.PI); ctx.fill(); return; }
      ctx.moveTo(P(4),P(5)); for(let i=1;i<n-1;i++){ const x=P(4+2*i), y=P(5+2*i); ctx.quadraticCurveTo(x,y,(x+P(6+2*i))/2,(y+P(7+2*i))/2); } ctx.lineTo(P(s.length-2),P(s.length-1)); ctx.stroke(); return; }
    if(k===4){ const l=Math.min(s[4],s[6]), r=Math.max(s[4],s[6]), t=Math.min(s[5],s[7]), b=Math.max(s[5],s[7]);
      ctx.ellipse((l+r)/2*f,(t+b)/2*f,Math.max(.5,(r-l)/2*f),Math.max(.5,(b-t)/2*f),0,0,2*Math.PI); ctx.stroke(); return; }
    skShape(k,s[4],s[5],s[6],s[7]).forEach((p,i)=>i?ctx.lineTo(p[0]*f,p[1]*f):ctx.moveTo(p[0]*f,p[1]*f)); if(k>=3) ctx.closePath(); ctx.stroke();
    if(k===2){ const a=Math.atan2(s[7]-s[5],s[6]-s[4]), L=(14+SK_WIDTH[s[1]]*2.2)*f; ctx.setLineDash([]); ctx.beginPath();
      ctx.moveTo(P(6)-L*Math.cos(a-0.45),P(7)-L*Math.sin(a-0.45)); ctx.lineTo(P(6),P(7)); ctx.lineTo(P(6)-L*Math.cos(a+0.45),P(7)-L*Math.sin(a+0.45)); ctx.stroke(); } }
  // Laufender Strich als Strich-Array (Formen mit Einrasten, wenn eingeschaltet) — dieselbe Gestalt, die skCommit anhängt
  function skLiveStroke(L){ if(L.k===0) return [0,L.w,L.d,L.c].concat(L.pts.map(Math.round));
    let a=[Math.round(L.x0),Math.round(L.y0),Math.round(L.x1),Math.round(L.y1)]; if(skGrid===2) a=[skSnap(a[0],SK_W),skSnap(a[1],SK_H),skSnap(a[2],SK_W),skSnap(a[3],SK_H)];
    return [L.k,L.w,L.d,L.c].concat(a); }
  function skDraw(){ skRaf=0; const c=skCv(); if(!c||!skFit()) return; const ctx=c.getContext('2d'), f=c.width/SK_W, cols=skColors(); ctx.clearRect(0,0,c.width,c.height);
    for(const s of skStrokes) skStroke(ctx,s,f,cols); if(skLive) skStroke(ctx,skLiveStroke(skLive),f,cols); }
  const skQueue=()=>{ if(!skRaf) skRaf=requestAnimationFrame(skDraw); };
  function skXY(ev){ const r=skCv().getBoundingClientRect(); return [Math.max(0,Math.min(SK_W,(ev.clientX-r.left)/r.width*SK_W)), Math.max(0,Math.min(SK_H,(ev.clientY-r.top)/r.height*SK_H))]; }
  const skMenuOpen=()=>[...document.querySelectorAll('.sk-menu')].some(m=>!m.classList.contains('hidden'));
  function skEraseAt(x,y){ const tol=SK_ERASE_TOL+(skErase&&skErase.touch?10:0), keep=skStrokes.filter(s=>!skHit(s,x,y,tol));
    if(keep.length!==skStrokes.length){ skStrokes=keep.length?Object.freeze(keep):SK_NONE; skQueue(); } }
  function skAbort(){ if(skErase){ skStrokes=skErase.before; skErase=null; } skLive=null; skQueue(); }
  function skPointerDown(ev){
    if(!skReady()) return;
    if(ev.pointerType==='pen') skPen=true;
    if(ev.pointerType==='touch'&&skPen) return;                                              // Finger und Handballen zählen nicht, solange ein Stift benutzt wird
    if(ev.button!==0) return;                                                               // nur die Haupttaste (Mittelklick bleibt unberührt)
    try{ skCv().setPointerCapture(ev.pointerId); }catch(_){}                                 // sofort: auch ein Loslassen außerhalb kommt an (run-12 b H-2)
    skDown.add(ev.pointerId);
    // Jede weitere Berührung bricht den laufenden Strich ab, egal wie groß. Gemessen auf GrapheneOS 16.10.2026: zweite Finger melden 53–80 px Breite, ein fester
    // Daumen 56×50, Handballen 53–60 — über die Kontaktfläche nicht zu trennen, darum keine Größen-Erkennung (Entscheidung Nutzer 16.10.2026)
    if(skDown.size>1){ skAbort(); skBlocked=true; return; }
    if(skBlocked) return;
    ev.preventDefault(); const a=document.activeElement; if(a&&a!==document.body&&a.blur) a.blur();
    if(skMenuOpen()){ closeMenus(); skBlocked=true; return; }                                // Tipp bei offenem Menü schließt nur das Menü
    activity();
    const [x,y]=skXY(ev);
    if(skErasing){ histPoint(); skErase={id:ev.pointerId, before:skStrokes, touch:ev.pointerType==='touch'}; skEraseAt(x,y); return; }
    if(skStrokes.length>=SK_STROKES||skTotal(skStrokes)>=SK_TOTAL){ toast(tr('sk.full')); skBlocked=true; return; }
    histPoint(); skLive={id:ev.pointerId, k:skTool, w:skW, d:skDashOn, c:skCol, pts:[x,y], x0:x, y0:y, x1:x, y1:y}; skQueue(); }
  function skPointerMove(ev){
    if(skErase&&ev.pointerId===skErase.id){ if(!skReady()) return skAbort(); const [x,y]=skXY(ev); skEraseAt(x,y); return; }
    if(!skLive||ev.pointerId!==skLive.id) return;                                            // kein passendes pointerdown (histTapGuard kann eins schlucken)
    if(!skReady()) return skAbort();
    const evs=(ev.getCoalescedEvents&&ev.getCoalescedEvents())||[]; const used=skTotal(skStrokes);
    for(const e of (evs.length?evs:[ev])){ const [x,y]=skXY(e);
      if(skLive.k!==0){ skLive.x1=x; skLive.y1=y; continue; }
      const n=skLive.pts.length; if(Math.hypot(x-skLive.pts[n-2],y-skLive.pts[n-1])<2) continue;
      if(n/2>=SK_PTS||used+n/2>=SK_TOTAL){ const full=used+n/2>=SK_TOTAL; skCommit(); skBlocked=true; if(full) toast(tr('sk.full')); return; }   // Strich endet an der Grenze
      skLive.pts.push(x,y); }
    skQueue(); }
  function skPointerUp(ev){ skDown.delete(ev.pointerId); if(!skDown.size) skBlocked=false;
    if(skErase&&ev.pointerId===skErase.id){ skErase=null; histPoint(); editorChanged(); renderCounter(); return; }
    if(skLive&&ev.pointerId===skLive.id) skCommit(); }
  function skPointerCancel(ev){ skDown.delete(ev.pointerId); if(!skDown.size) skBlocked=false; if((skLive&&skLive.id===ev.pointerId)||(skErase&&skErase.id===ev.pointerId)) skAbort(); }
  // Laufenden Strich anhängen: Freihand vereinfacht, Formen eingerastet; Größe null (nur getippt) zählt bei Formen nicht. Neuer Stand nur, wenn der
  // Sanitizer ihn annähme — sonst kein Strich und ein Hinweis (Sicherheitsnetz, die Bedienung hält die Grenzen schon vorher ein)
  function skCommit(){ const L=skLive; skLive=null; if(!L){ skQueue(); return; }
    let s=skLiveStroke(L);
    if(L.k===0){ const q=skSimplify(L.pts); if(q.length<2){ skQueue(); return; } s=[0,L.w,L.d,L.c].concat(q); }
    else if(s[4]===s[6]&&s[5]===s[7]){ skQueue(); return; }
    const next=Object.freeze(skStrokes.concat([Object.freeze(s)]));
    if(!sanitizeSketch(next)){ toast(tr('sk.full')); skQueue(); return; }
    skStrokes=next; skQueue(); histPoint(); editorChanged(); renderCounter(); }
  // Undo/Redo beendet einen laufenden Strich bzw. Radierzug (run-12 b H-1: sonst hängte skCommit ihn nach einem Wechsel zu Text an, oder ein Abbruch stellte
  // den Stand von vor dem Undo wieder her)
  function skApply(st){ skLive=null; skErase=null; if(st.type==='sketch'){ if(skStrokes!==st.sk){ skStrokes=st.sk; } } else skStrokes=SK_NONE; skQueue(); }
  function skReset(){ skGen++; if(skRaf){ cancelAnimationFrame(skRaf); skRaf=0; } const c=skCv();
    if(c){ for(const id of skDown){ try{ c.releasePointerCapture(id); }catch(_){} } try{ c.getContext('2d').clearRect(0,0,c.width,c.height); }catch(_){} c.width=0; c.height=0; }
    skStrokes=SK_NONE; skLive=null; skErase=null; skDown.clear(); skBlocked=false; skPen=false; skErasing=false; skRenderBar(); }
  // Werkzeugleiste: Zustand an den Knöpfen (on/aria-pressed), Symbol des Werkzeugs, Strich-Muster, Gitter-Zustand
  function skRenderBar(){ const wrap=$('sk-wrap'); if(!wrap) return;
    for(let i=0;i<SK_KINDS;i++) $('sk-t'+i).classList.toggle('on',!skErasing&&skTool===i);
    for(let i=0;i<SK_SIZES;i++) $('sk-w'+i).classList.toggle('on',skW===i);
    for(let i=0;i<2;i++) $('sk-d'+i).classList.toggle('on',skDashOn===i);
    for(let i=0;i<SK_COLORS;i++) $('sk-c'+i).classList.toggle('on',skCol===i);
    const ic=$('sk-tool-ic'), src=$('sk-t'+skTool).querySelector('svg'); if(ic&&src) ic.replaceChildren(src.cloneNode(true));
    const sw=$('sk-sw'); sw.className='sk-line w'+skW+(skDashOn?' dash':''); sw.style.color=['var(--neon)','var(--yellow)','var(--red)','#fff'][skCol];
    const er=$('sk-erase'); er.classList.toggle('on',skErasing); er.setAttribute('aria-pressed',skErasing?'true':'false'); wrap.classList.toggle('erase',skErasing);
    wrap.classList.toggle('grid',skGrid>0); $('sk-snap').classList.toggle('hidden',skGrid!==2);
    const g=$('sk-grid'), gt=tr('sk.grid'+skGrid); g.title=gt; g.setAttribute('aria-label',gt); g.classList.toggle('on',skGrid>0); }
  function skMenu(id){ const m=$(id); if(!m||!editing) return; const was=!m.classList.contains('hidden'); closeMenus(); if(!was) m.classList.remove('hidden'); }
  function skToolPick(a){ a=Number(a); if(Number.isInteger(a)&&a>=0&&a<SK_KINDS) skTool=a; skErasing=false; closeMenus(); skRenderBar(); }
  function skSizePick(a){ a=Number(a); if(Number.isInteger(a)&&a>=0&&a<SK_SIZES) skW=a; skErasing=false; skRenderBar(); }
  function skDashPick(a){ skDashOn=Number(a)===1?1:0; skErasing=false; skRenderBar(); }
  function skColorPick(a){ a=Number(a); if(Number.isInteger(a)&&a>=0&&a<SK_COLORS) skCol=a; skErasing=false; skRenderBar(); }
  function skEraser(){ skErasing=!skErasing; closeMenus(); skRenderBar(); }
  function skGridStep(){ skGrid=(skGrid+1)%3; try{ localStorage.setItem(SK_GRID_KEY,String(skGrid)); }catch(_){} closeMenus(); skRenderBar(); }
  // „Alles löschen“ nur mit Rückfrage (eigener Dialog, nie der System-Bestätigungsdialog); danach prüfen, ob noch dieselbe Skizze offen und entsperrt ist. Ein Schritt, ↶ holt zurück.
  async function skClear(){ closeMenus(); if(!editing||formType!=='sketch'||!skStrokes.length) return; const gen=skGen;
    if(!(await ask(tr(skStrokes.length===1?'sk.clearAsk1':'sk.clearAsk',{n:skStrokes.length}),{ok:'sk.clearOk',danger:true}))) return;
    if(!VAULT||!editing||formType!=='sketch'||skGen!==gen) return;
    histPoint(); skStrokes=SK_NONE; skQueue(); histPoint(); editorChanged(); renderCounter(); }
  function copyCurrent(){ if(!editing||formType==='sketch') return; copyText(noteText(readDraft()),'what.note'); }
  // „Als Datei“ (v1.12): die offene Notiz als Markdown — KLARTEXT. Inhalt = derselbe Text wie „Kopieren“ (noteText) plus Zeilenende, nur nach Rückfrage.
  // Name neutral (notiz-JJJJ-MM-TT-HHMMSS.md), nie der Titel: der stünde sonst im Dateiverlauf (KDE „Zuletzt verwendet“, Android), in Mail-Betreffs usw.
  // Android: Datei in den App-Cache, je Export ein frischer Zufallsordner unter EXPORT_DIR (gleiche URI = gleiche Freigabe, Audit run-10 a-2), Teilen
  // OHNE den Text als EXTRA_TEXT. EXPORT_DIR wird beim Start, beim Entsperren und vor jedem neuen Export geleert — NICHT beim Sperren: bei „Sperren im
  // Hintergrund: sofort“ sperrt die App schon beim Öffnen des Teilen-Dialogs, das gewählte Ziel liest die Datei erst danach. Ein „abgebrochen“ des
  // Share-Plugins löscht NICHT (es meldet auch echtes Teilen an ein Ziel im Dialog-Fenster so), es entfällt nur die Erfolgsmeldung.
  // Desktop zweistufig (Audit run-10 b-1): erst der Speichern-Dialog (saveText.pick → Kennung), dann prüft die App, ob sie noch offen ist, und erst dann
  // geht der Text an die Hülle (saveText.write) — sperrt sie währenddessen, wird nichts geschrieben. Browser: Download. Meldungen nur bei offener Sitzung.
  const EXPORT_DIR='export';
  let exportDropped=false;   // Desktop: Wahl im Dialog kam erst nach einer Sperre → nichts geschrieben; nach dem nächsten Entsperren sagen (run-10 d2-1)
  function exportName(){ const d=new Date(), z=n=>String(n).padStart(2,'0');
    return (LANG==='en'?'note-':'notiz-')+d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())+'-'+z(d.getHours())+z(d.getMinutes())+z(d.getSeconds())+'.md'; }
  async function dropExports(){ const FS=isNative&&CAP.Plugins&&CAP.Plugins.Filesystem; if(!FS) return;
    try{ await FS.rmdir({path:EXPORT_DIR, directory:'CACHE', recursive:true}); }catch(_){} }   // fehlt der Ordner, wirft rmdir — dann ist nichts zu tun
  // Leer = kein Titel, kein Text, kein Punkt mit Text (Leerzeichen zählen nicht) — sonst fragte die App bei einer frischen Checkliste „unverschlüsselt?“ (run-10 c-1)
  // Wie „Fertig“/sanitizeEntry: Titel und Punkte über line() (unsichtbare Zeichen wie U+200B zählen nicht, run-10 e2-5), Text über trim() wie isBlank
  const exportEmpty=d=>!line(d.title,CAPS.title)&&!String(d.body||'').trim()&&!(d.items||[]).some(x=>line(x.text,CAPS.item));
  async function saveCurrent(){ if(formType==='sketch') return;   // Skizzen: „Als Datei“ vorerst nicht (v1.14, Entscheidung E2), Knopf ausgeblendet
    if(!editing||!DEK||saveCurrent._busy) return; const session=VAULT, alive=()=>!!DEK&&VAULT===session;
    if(exportEmpty(readDraft())) return toast(tr('exp.empty'));
    if(!(await ask(tr(isNative?'exp.askNative':'exp.ask'),{ok:isNative?'exp.okNative':'exp.ok'}))) return;
    if(!editing||!alive()||saveCurrent._busy) return;   // während der Rückfrage gesperrt, Notiz geschlossen oder schon unterwegs
    const d=readDraft(); if(exportEmpty(d)) return toast(tr('exp.empty'));
    const name=exportName(), content=noteText(d)+'\n';
    saveCurrent._busy=true;
    try{
      if(isNative){
        const FS=CAP.Plugins&&CAP.Plugins.Filesystem, SH=CAP.Plugins&&CAP.Plugins.Share; if(!FS||!SH) throw new Error('plugin');
        const sub=Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('');
        await dropExports(); if(!alive()) return;
        const w=await FS.writeFile({path:EXPORT_DIR+'/'+sub+'/'+name, data:content, directory:'CACHE', encoding:'utf8', recursive:true});
        if(!alive()){ dropExports(); return; }   // zwischen Schreiben und Teilen gesperrt: nicht teilen, Klartext gleich wieder weg (run-10 d2-2)
        let shared=false; try{ await SH.share({title:name, url:w.uri}); shared=true; }catch(_){}
        if(shared&&alive()) toast(tr('exp.doneShare',{n:name}),{ms:8000});
      } else if(DESK){
        const tok=await DESK.saveText.pick(name); if(!tok) return;   // abgebrochen
        // während des Dialogs gesperrt: nichts schreiben und es sagen (ohne Namen) — gleich, wenn schon wieder entsperrt, sonst nach dem nächsten Entsperren
        if(!alive()){ if(DEK) toast(tr('exp.dropped'),{ms:8000}); else exportDropped=true; return; }
        const n=await DESK.saveText.write(tok, content); if(n&&alive()) toast(tr('exp.done',{n}),{ms:8000});
      } else { downloadFile(name, content, 'text/markdown;charset=utf-8'); toast(tr('exp.done',{n:name}),{ms:8000}); }
    }catch(e){ if(alive()) toast(tr('exp.failed',{e:String(e&&e.message||e)}),{ms:8000}); }
    finally{ saveCurrent._busy=false; }
  }
  async function deleteCurrent(){ if(!editing||!editId) return; if(!byId(editId)) return;
    // Erst den Entwurf festschreiben (stoppt den Autosave-Timer): feuerte er während der Rückfrage, ersetzte commitEditor das Objekt, und die
    // Identitätsprüfung unten traf nichts — Toast meldete „im Papierkorb“, die Notiz lebte weiter (Audit run-2 #5). Nach dem await frisch per ID holen.
    await commitEditor(true); if(!VAULT||!editing||!editId) return;
    const e=byId(editId); if(!e) return;
    // Bei vollem Papierkorb vernichtet diese Löschung die älteste — das muss dastehen, bevor der Nutzer zustimmt (Audit run-5 #1).
    const t=trash(), full=t.length>=MAX_TRASH, oldest=full?t[t.length-1]:null;
    if(!(await ask(full?tr('confirm.deleteFull',{t:titleOf(e),m:MAX_TRASH,o:titleOf(oldest),od:fmtDate(oldest.deleted)})
                      :tr('confirm.delete',{t:titleOf(e),d:TRASH_DAYS}),{ok:'dlg.toTrash',danger:true}))) return;
    if(!VAULT||!editing||editId!==e.id) return;                   // während der Rückfrage gesperrt oder verlassen
    const cur=byId(e.id); if(!cur) return;                        // (Import) verschwunden — nie ein fremdes Objekt treffen
    clearTimeout(autosaveTimer); autosaveTimer=null;
    const snapshot=VAULT.entries.slice(), iso=nowIso();
    const next=VAULT.entries.map(x=>x===cur?Object.assign({},cur,{updated:iso, deleted:iso}):x);   // neues Array (Audit run-1 #2)     // in den Papierkorb — der Inhalt bleibt TRASH_DAYS erhalten
    VAULT.entries=next;
    editing=false; editId=null; resetForm();
    persist().then(()=>{ tab('list'); toast(tr('toast.trashed',{d:TRASH_DAYS}),{action:{label:tr('toast.undo'),fn:()=>undoDelete(e.id)},ms:UNDO_MS}); }).catch(e2=>{ rollback(snapshot,next)(e2); if(VAULT) openEditor(e.id); }); }
  // Rückgängig (v1.1 Punkt 3): holt die eben gelöschte Notiz über den Wiederherstellen-Pfad zurück (updated=jetzt ⇒ schlägt die Löschmarke überall)
  function undoDelete(id){ if(!VAULT) return; const e=trashById(id); if(!e) return toast(tr('toast.undoGone')); restoreEntry(id); }

  /* ---------- Papierkorb (Alien Pass v1.5) ---------- */
  // Zähler am Symbol in der Suchzeile; leer bleibt das Symbol sichtbar (nur gedimmt), damit man es findet, bevor man es braucht.
  function renderTrashBtn(){ const b=$('trash-btn'), n=$('trash-n'); if(!b||!n) return; const c=trash().length;
    n.textContent=c?String(c):''; b.classList.toggle('ghost',c===0); b.title=b.ariaLabel=tr('trash.btn'); }
  function openTrash(){ tab('trash'); }
  // BEWUSST nur Titel, Typ und Löschdatum: kein Inhalt, nicht anklickbar. Wer den Inhalt braucht, stellt erst wieder her —
  // sonst wäre eine per fremder .notes eingeschleuste Notiz mit vertrautem Titel ein bequemer Phishing-Weg.
  function renderTrash(){
    if(!VAULT) return;
    const list=$('trash-list'); list.replaceChildren();
    const items=trash();
    $('trash-msg').textContent=items.length?(items.length>=MAX_TRASH?tr('trash.countFull',{n:items.length}):tr('trash.count',{n:items.length,d:TRASH_DAYS,m:MAX_TRASH})):'';
    $('trash-empty-btn').classList.toggle('hidden',!items.length);
    renderTrashBtn();
    if(!items.length){ list.appendChild(el('div','empty',tr('trash.empty'))); return; }
    for(const e of items){
      const row=el('div','entry static');
      row.appendChild(avatar(e,()=>((e.title.trim()[0])||'·').toUpperCase()));
      const main=el('div','main'); main.appendChild(el('div','t',titleOf(e)));
      main.appendChild(el('div','u',tr('trash.deletedOn',{d:fmtDate(e.deleted)}))); row.appendChild(main);
      const badges=el('div','badges'); if(e.type!=='text') badges.appendChild(el('span','pill type',tr(e.type==='list'?'pill.list':'pill.sketch'))); row.appendChild(badges);
      list.appendChild(row);
      const acts=el('div','row'); acts.style.margin='0 0 12px';
      const r=el('button','btn sm',tr('trash.restore')); r.dataset.action='restoreEntry'; r.dataset.arg=e.id;
      const d=el('button','btn sm danger',tr('trash.purge')); d.dataset.action='purgeEntry'; d.dataset.arg=e.id;
      acts.appendChild(r); acts.appendChild(d); list.appendChild(acts);
    }
  }
  function restoreEntry(id){ const e=trashById(id); if(!e) return toast(tr('toast.noEntry'));
    if(liveCount(VAULT.entries)>=MAX_ENTRIES) return toast(tr('err.tooMany'));
    const snapshot=VAULT.entries.slice();
    const next=VAULT.entries.map(x=>x===e?Object.assign({},e,{updated:nowIso(), deleted:null}):x);   // neues Array (Audit run-1 #2)   // neueres updated ⇒ schlägt die Löschmarke auf anderen Geräten
    VAULT.entries=next;
    persist().then(()=>{ renderTrash(); renderList(); toast(tr('toast.restored')); }).catch(rollback(snapshot,next)); }
  async function purgeEntry(id){ const e=trashById(id); if(!e) return; if(!(await ask(tr('confirm.purge',{t:titleOf(e)}),{ok:'dlg.deleteForever',danger:true}))) return;
    if(!VAULT||trashById(id)!==e) return;                        // während der Rückfrage gesperrt oder Stand verändert
    const snapshot=VAULT.entries.slice();
    const next=VAULT.entries.map(x=>x===e?tombstone(e, nowIso()):x);   // neues Array (Audit run-1 #2)                                 // updated=jetzt ⇒ der leere Stand gewinnt überall
    VAULT.entries=next;
    persist().then(()=>{ renderTrash(); renderList(); toast(tr('toast.purged')); }).catch(rollback(snapshot,next)); }
  async function emptyTrash(){ if(!VAULT) return; const n=trash().length; if(!n) return;
    if(!(await ask(tr('confirm.emptyTrash',{n}),{ok:'dlg.deleteForever',danger:true}))) return;
    if(!VAULT) return; const t=trash(); if(!t.length) return;   // während der Rückfrage gesperrt; Stand frisch lesen
    const snapshot=VAULT.entries.slice(), iso=nowIso(), ids=new Set(t.map(e=>e.id));
    const next=VAULT.entries.map(e=>ids.has(e.id)?tombstone(e,iso):e);
    VAULT.entries=next;
    persist().then(()=>{ renderTrash(); renderList(); toast(tr('toast.trashEmptied')); }).catch(rollback(snapshot,next)); }

  /* ---------- Passphrase-Vorschlag + Stärke (Setup, Passphrase-Wechsel) ---------- */
  const whyText=why=>why.map(k=>tr('why.'+k)).join(', ');
  function suggestPass(){ const r=genWords(6,'-',false,false); if(!r.pw) return toast(tr('toast.wordsMissing')); $('setup-pass1').value=r.pw; $('setup-pass2').value=r.pw;
    document.querySelectorAll('#screen-setup [data-showpass]').forEach(b=>setEye(b,true)); meterSetup(); toast(tr('toast.suggest')); }
  function renderMeter(inId,outId){ const p=$(inId).value, o=$(outId); if(!p){ o.textContent=''; return; } const c=passCheck(p), st=c.level; /(?:)/.exec(''); const col=['var(--red)','var(--orange)','var(--text-mid)','var(--neon)'][st]; o.replaceChildren();
    const txt=p.length<12?tr('pass.s0'):c.weak?tr('pass.weak',{why:whyText(c.why)}):tr('pass.est',{s:tr('pass.s'+st)})+(c.why.length?' · '+tr('pass.has',{why:whyText(c.why)}):'');
    const s=el('span'), bars=el('span','meter-bars'); bars.setAttribute('aria-hidden','true'); for(let i=0;i<4;i++) bars.appendChild(el('i',i<=st?'on':null));   // vier Balken als CSS statt Zeichen (v1.16 fix-sym)
    s.append(bars,txt); s.style.color=col; o.appendChild(s); }
  function meterSetup(){ renderMeter('setup-pass1','setup-meter'); }
  function meterCp(){ renderMeter('cp1','cp-meter'); }

  /* ---------- Backup export / import (.notes) — wortgleich Alien Pass ---------- */
  const CAP = window.Capacitor || null;
  const isNative = !!(CAP && CAP.isNativePlatform && CAP.isNativePlatform());
  const SC = (isNative && CAP.Plugins && CAP.Plugins.SecureClip) ? CAP.Plugins.SecureClip   // eigenes Mini-Plugin (patch-hardening.mjs)
           : (DESK && DESK.clip) || null;
  // Markierten Text lesen (Strg+C/Strg+X, am Desktop auch für die X11-Auswahl unten, auf Android für die Auswahlleiste).
  // AUCH maskierte Felder (type=password) melden: Chromium legt ihre Markierung im KLARTEXT in die X11-Auswahl (Messung 23.09.2026, Electron 44, X11)
  let selFrom=null;   // Feld, aus dem selText zuletzt gelesen hat (für clipGateSel, B-1)
  const selText=()=>{ const a=document.activeElement; selFrom=null;
    if(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA')&&typeof a.selectionStart==='number'){ selFrom=a; return a.value.substring(a.selectionStart,a.selectionEnd); }
    // Liegt der Fokus nicht im Feld (Klick auf einen Knopf), liefert getSelection() für ein markiertes Passwortfeld dessen PUNKTE — als Meldung überschrieben
    // sie den Hash des echten Werts in PRIMARY, Sperren und Frist ließen ihn liegen (Alien Pass Gerätetest 03.10.2026). Chromium beschreibt diese Auswahl als LEERE
    // Range an der Stelle des Feldes, String() liefert trotzdem die Punkte. Dann das Feld dort auflösen und seinen echten markierten Wert nehmen — so stimmt
    // der Hash, und Strg+C/Strg+X laufen weiter über die Brücke statt über Chromium ohne KDE-Hinweis (Pass-Audit Runde 4); sonst nichts.
    const g=window.getSelection(); if(!g||!g.rangeCount) return '';
    const r=g.getRangeAt(0);
    // Android (v1.13): eine versteckte Feld-Markierung (Fokus schon auf einem Knopf) kopiert Chromium dort nicht — die App auch nicht (Release-Audit v1.13 a2)
  if(r.collapsed){ if(!DESK) return ''; const n=r.startContainer&&r.startContainer.childNodes?r.startContainer.childNodes[r.startOffset]:null;
      if(n&&(n.tagName==='INPUT'||n.tagName==='TEXTAREA')&&typeof n.selectionStart==='number'&&n.selectionStart!==n.selectionEnd){ selFrom=n; return n.value.substring(n.selectionStart,n.selectionEnd); }
      return ''; }
    return String(g); };
  // Kopieren und Ausschneiden laufen über die App statt über Chromium: am Desktop über die Brücke, auf Android seit v1.13 über SecureClip (sensibel markiert,
  // Frist, Löschen beim Sperren). Dort lösen die Auswahlleiste („Kopieren“/„Ausschneiden“) und Strg+C/Strg+X an einer angesteckten Tastatur dasselbe copy/cut
  // aus — ohne Abfangen lag die Kopie unmarkiert und ohne Frist in der Zwischenablage, auch nach dem Sperren (Audit run-10 e2-8, Gerätetest 13.10.2026).
  // „Teilen“, „Websuche“ und „Übersetzen“ in der Leiste gehen ohne Zwischenablage an eine andere App: benannte Grenze (UI-INVARIANTEN.md).
  if((DESK&&DESK.clip&&typeof DESK.clip.selected==='function')||(isNative&&!DESK&&CAP.Plugins&&CAP.Plugins.SecureClip)){
    // Android: bleibt der Fokus in einem Feld, während anderswo Text markiert ist, klappt Chromium die Feld-Markierung zusammen und kopiert die Seiten-Markierung —
    // selText() liefert dann '' und die Kopie liefe unmarkiert an der App vorbei (Faktencheck v1.13 M4, im Testbrowser nachgestellt). Dann die Seiten-Markierung nehmen —
    // AUCH wenn sie das Feld einschließt („Alle auswählen“, Griff über das Feld gezogen): Chromiums eigene Kopie nähme dann die Werte sichtbarer Felder mit,
    // eine aufgedeckte Passphrase im Klartext; String(g) enthält keine Feldwerte (Release-Audit v1.13 a-1, gemessen).
    const outSel=()=>{ const a=document.activeElement, g=window.getSelection(); if(DESK||!a||(a.tagName!=='INPUT'&&a.tagName!=='TEXTAREA')||!g||!g.rangeCount) return '';
      return g.getRangeAt(0).collapsed?'':String(g); };
    // Android: String(getSelection()) folgt CSS text-transform (Markdown-Überschrift „KOPF“ statt „Kopf“) — für die Dauer des Lesens abschalten, wie Chromiums
    // eigene Kopie (Release-Audit v1.13 a-2). Am Desktop unverändert: dort hängt die PRIMARY-Meldung am selben Text, ändern nur mit Messung in der Hülle.
    // Klasse nur am gemeinsamen Elternelement der Markierung, nicht an <html>: sonst Stil-Neuberechnung der ganzen Seite bei jeder Kopie (v1.14, Alien Pass
    // v1.22 run-12 a-5). text-transform erbt — none am Elternelement gilt für alles darunter, auch wenn die Großschrift weiter oben gesetzt ist.
    const plainSel=f=>{ if(DESK) return f(); const g=window.getSelection(), c=g&&g.rangeCount?g.getRangeAt(0).commonAncestorContainer:null;
      const h=(c&&(c.nodeType===1?c:c.parentElement))||document.documentElement; h.classList.add('copy-plain'); try{ return f(); } finally{ h.classList.remove('copy-plain'); } };
    // Strg+C auf Markiertem: nicht Chromium kopieren lassen (ohne KDE-Hinweis, ohne Löschen → Klipper-Verlauf), sondern über die Brücke bzw. SecureClip
    document.addEventListener('copy',ev=>{ if(fbCopy) return; const t=plainSel(()=>selText()||outSel()); selFrom=null; if(!t) return; ev.preventDefault(); copyText(t,'what.sel'); });
    // Strg+X / Shift+Entf ebenso (Audit run-7 #1); danach die Markierung im Feld entfernen: execCommand('delete') hält Rückgängig intakt
    document.addEventListener('cut',ev=>{ const a=document.activeElement, t=selText(); selFrom=null; if(!t) return; ev.preventDefault(); copyText(t,'what.sel');
      if(!a||(a.tagName!=='INPUT'&&a.tagName!=='TEXTAREA')||typeof a.selectionStart!=='number'||a.readOnly||a.disabled) return;   // Fokus auf Kästchen/Knopf: nur kopieren (setRangeText warf dort, Release-Audit v1.7 B-N1)
      const ed=isEdField(a); if(ed) histPoint();   // Ausschneiden = eigener Schritt im Verlauf (v1.10)
      let done=false; try{ done=document.execCommand('delete'); }catch(_){}
      if(!done){ a.setRangeText('',a.selectionStart,a.selectionEnd,'end'); a.dispatchEvent(new Event('input',{bubbles:true})); }
      if(ed) histPoint(); });
  }
  // X11-Auswahl: mit der Maus Markiertes landet ohne Strg+C in der Auswahl (Mittelklick fügt ein). Am Desktop der Hülle melden
  // und mit der Kopier-Frist mitlöschen; läuft schon eine Frist, gilt diese (Alien Pass Gerätetest 22.09.2026).
  if(DESK&&DESK.clip&&typeof DESK.clip.selected==='function'){
    // Auch auf Sperr-/Einrichtungsbildschirm (DEK null): eine markierte Passphrase läge sonst unbegrenzt in der Auswahl — beim Verlassen des Bildschirms wird gelöscht (leaveGate)
    // Frist SYNCHRON vor der Meldung scharf machen: ein Klick auf „Jetzt sperren“ meldet per mouseup und sperrt im selben Klick — mit armClip erst in der
    // IPC-Antwort fand lock() noch kein clipOwnedAt, und die Markierung lag bis zum Ablauf der Frist in PRIMARY (Release-Audit v1.7 B-N2). Die IPC ist geordnet:
    // das clear() der Sperre kommt in der Hülle (eine Kette) nach dieser Meldung an. Scheitert die Meldung, löscht der Zeitgeber nur eigene Hashes (harmlos).
    // Nach der Antwort ZUSÄTZLICH nachschärfen: lief gerade ein Löschen (clipOwnedAt noch gesetzt, sync nichts zu tun), setzt dessen ok() die Frist
    // danach auf 0 — die neue Markierung läge sonst ohne Frist in PRIMARY (Querfund Alien Pass Release-Audit v1.19 B-1).
    const report=(t,from,peek)=>{ if(!t) return;
      clipGateSel=!!(from&&GATE_IDS.includes(from.id));
      if(!clipOwnedAt) armClip();
      let p=null; try{ p=DESK.clip.selected(t,peek===true); }catch(_){ p=null; }
      if(p&&p.then) p.then(()=>{ if(!clipOwnedAt) armClip(); },()=>{}); };
    // selFrom nach jeder Meldung loslassen: sonst hielt es nach Schließen/Sperren ein losgelöstes Editorfeld samt Text (Release-Audit v1.10 a-2)
    // peek (v1.14, Release-Audit run-12 b3-1/b3-2): die Hülle liest PRIMARY nur bei EIGENEM Ziehen (Maustaste gehalten oder Loslassen nach einem Ziehen) —
    // dann hat Chromium es gerade selbst geschrieben, das Lesen ist lokal. Las sie bei jeder Meldung, hing sie an einem eingefrorenen fremden Besitzer (eine von
    // Klipper gespiegelte Kopie blieb nach Frist, Sperre und Beenden stehen) und merkte eine fremde Auswahl, die zufällig Anfang/Ende der Markierung war.
    let selHeld=false;
    // Und nur, wenn diese Mausbedienung die Markierung tatsächlich geändert hat (run-12 r4-1): ein Klick mit Zittern, ein dragstart oder ein fehlendes mouseup nach
    // Ziehen-und-Ablegen lasen PRIMARY sonst, ohne dass Chromium es gerade geschrieben hatte.
    // Letzte nicht leere Markierung während des Drückens (v1.15, Querfund Alien Pass v1.23 run-13 r2a-2): zog man bei gedrückter Taste zurück zum Anfang, meldete
    // onSel nur den leeren Endstand (report bricht bei '' ab) — PRIMARY behielt den letzten nicht leeren Stand nach Frist und Sperre. Ist der Endstand leer, wird
    // dieser gemeldet. Seite: den Text der AUSWAHL merken, nicht die Range — String(Range) weicht an Elementgrenzen in den Zeilenumbrüchen ab, Chromium legt
    // String(Selection) nach PRIMARY (Pass run-13 h2 „dquer“). Kein Neusetzen der Auswahl.
    // Feld: den markierten TEXT beim Ziehen merken, nicht [feld,s,e] (v1.15, Release-Audit run-13 a-2): leerte eine Pforte das Gate-Feld, während die Maus darin
    // noch eine Markierung hielt (Fehlversuch/Erfolg nach Argon2), las lastText() beim Loslassen das leere Feld — die Markierung, die Chromium beim Ziehen nach
    // PRIMARY gelegt hatte, wurde nie gemeldet. Die Kopie lebt nur bis zum nächsten Loslassen, dragstart oder selReset (Sperre).
    let selLast=null;   // {t:Text, f:Feld|null}
    const lastText=()=>selLast?selLast.t:'';
    // peek für die gemerkte Meldung (Pass run-13 na-1): nach Nachrollen + Zurückziehen stand der gemerkte Stand nie in PRIMARY — die Hülle merkt den kürzeren
    // PRIMARY-Stand, wenn er Anfang oder Ende der Meldung ist
    // lp===false: den gemerkten Stand OHNE peek melden (Release-Audit run-13 r2a-1: nach einem verlorenen mouseup hat Chromium nicht gerade geschrieben)
    const onSel=(pk,lp)=>{ const t=selText(), f=selFrom; selFrom=null; if(!t&&selLast){ const l=lastText(), lf=selLast.f; if(l) report(l,lf,lp!==false); }
      report(t,f,pk===true||(selHeld&&selMoved())); };
    reportSel=onSel;
    // Markieren bis an den Rand (v1.14, run-12 b-1 MITTEL, in der Hülle gemessen): rollt Chromium beim Ziehen nach, während die Maus ruht, wächst die Markierung
    // ohne Eingabeereignis — PRIMARY behält den Stand der letzten Mausbewegung, die Meldung trägt den Endstand, die Hashes passten nie, und PRIMARY wurde weder
    // nach der Frist noch beim Sperren gelöscht. Darum im mouseup (noch im Eingabeereignis) die Markierung einmal neu setzen: Chromium schreibt PRIMARY dann
    // mit dem Endstand. Feld: Cursor kurz zusammen, dann wieder aufziehen, Rollstand zurück; Seite: collapse auf den Anker, extend zum Fokus.
    const reselect=()=>{ try{ const a=document.activeElement;
        if(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA')&&typeof a.selectionStart==='number'){ const s0=a.selectionStart, e0=a.selectionEnd, d0=a.selectionDirection; if(s0===e0) return;
          const st=a.scrollTop, sl=a.scrollLeft; a.setSelectionRange(s0,s0); a.setSelectionRange(s0,e0,d0); a.scrollTop=st; a.scrollLeft=sl; return; }
        const g=window.getSelection(); if(!g||!g.rangeCount||g.isCollapsed||!g.anchorNode||!g.focusNode) return;
        const an=g.anchorNode, ao=g.anchorOffset, fn=g.focusNode, fo=g.focusOffset; g.collapse(an,ao); g.extend(fn,fo); }catch(_){} };
    // Nur nach einem ZIEHEN neu setzen (run-12 b2-1, Rückschritt aus b-1): im mouseup läuft reselect vor Chromiums eigener Behandlung des Loslassens — bei
    // einem Klick ohne Bewegung (in eine Markierung, Doppelklick, Umschalt+Klick) klappte Chromium die Markierung danach nicht mehr zusammen, Weitertippen
    // überschrieb den markierten Text. Ohne Mausbewegung gibt es kein Nachrollen, dort bleibt alles bei Chromium.
    // Und nur, wenn sich die Markierung seit dem Drücken geändert hat (run-12 b3 H-1): ein Klick mit Zittern oder ein Ziehen über einen Knopf schrieb eine
    // stehende, nach der Frist schon gelöschte Markierung sonst neu nach PRIMARY.
    // Beim Drücken BEIDE Darstellungen merken (Seiten-Range und [s,e] des fokussierten und des Ziel-Feldes) und gleich mit gleich vergleichen (v1.15, Querfund
    // Alien Pass v1.23 run-13 a-1, gleicher Code): wanderte der Fokus zwischen Drücken und Loslassen (Zitter-Klick auf ein Kästchen bei markiertem Feld, in ein
    // Feld mit verdeckter Markierung), verglich die erste Fassung Feld mit Seiten-Range → immer „geändert“ → reselect und peek ohne eigenes Ziehen (alte
    // Markierung wieder in PRIMARY, Spiegel blieb stehen).
    let selDrag=false, selAtDown=[[],[]];
    const isFld=a=>!!a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA')&&typeof a.selectionStart==='number';
    const pgKey=()=>{ const g=window.getSelection(); return g&&g.rangeCount?[g.anchorNode,g.anchorOffset,g.focusNode,g.focusOffset]:[]; };
    const selKeyAt=t=>{ try{ return [pgKey(),[document.activeElement,t].filter(isFld).map(a=>[a,a.selectionStart,a.selectionEnd])]; }catch(_){ return [[],[]]; } };
    const selSame=(x,y)=>x.length===y.length&&x.every((v,i)=>v===y[i]);
    const selMoved=()=>{ try{ const a=document.activeElement;
        if(isFld(a)){ const o=selAtDown[1].find(x=>x[0]===a); return !o||o[1]!==a.selectionStart||o[2]!==a.selectionEnd; }
        return !selSame(selAtDown[0],pgKey()); }catch(_){ return true; } };
    // selAtDown nach jedem Loslassen, Ziehen-und-Ablegen und beim Sperren leeren (run-12 r4-2): es hielt sonst nach der Sperre einen losgelösten Textknoten der
    // Markdown-Ansicht samt Notiztext bis zum nächsten Drücken fest (Klasse selFrom, v1.10 a-2).
    selReset=()=>{ selAtDown=[[],[]]; selHeld=false; selDrag=false; selLast=null; };
    // Nach der Meldung beim Fensterwechsel/Verstecken (vor clearGateInputs) den Schnappschuss verwerfen (Release-Audit run-13 r2a-1): er hielt sonst die Passphrase
    // (V8-Teilstring auf den ganzen Feldwert) bis zur nächsten Mausbewegung und meldete sie danach erneut mit peek
    selForget=()=>{ selLast=null; };
    document.addEventListener('mousedown',ev=>{ if(ev.button===0){ selDrag=false; selHeld=true; selLast=null; selAtDown=selKeyAt(ev.target); } },true);
    const merkLast=()=>{ try{ const a=document.activeElement; if(isFld(a)){ if(a.selectionStart!==a.selectionEnd) selLast={t:a.value.substring(a.selectionStart,a.selectionEnd),f:a}; }
        else { const g=window.getSelection(); if(g&&g.rangeCount&&!g.isCollapsed) selLast={t:String(g),f:null}; } }catch(_){} };
    // Je Mausbewegung zweimal merken: im Capture (VOR Chromiums Schritt — der Stand, den PRIMARY beim Zurückziehen bis zum Anfang behält) und gleich danach
    // (setTimeout 0, NACH dem Schritt — beim Vergrößern legt Chromium diesen Stand nach PRIMARY; Release-Audit run-13 a-2: der Capture allein meldete 14 statt
    // 17 Zeichen, die Hülle hätte PRIMARY nie zugeordnet). NICHT bei selectionchange: das Nachrollen ohne Mausbewegung ändert die Markierung ohne PRIMARY —
    // die erste a-2-Fassung merkte diese Zwischenstände, verify-desktop [2y] zurnach wurde rot (Rückschritt, gemessen).
    document.addEventListener('mousemove',ev=>{ if((ev.buttons&1)&&selHeld){ merkLast(); setTimeout(()=>{ if(selHeld) merkLast(); },0); } },true);
    // Beim ERSTEN Bewegen den Stand nach Chromiums Fokuswechsel neu merken (v1.15, Pass run-13 r2a-1, Rückschritt durch a-1 allein): hatte ein Feld noch eine
    // verdeckte Vollmarkierung [0,len] (Tab-Fokus, Strg+A, select()) und lag der Fokus anderswo, ergab erneutes Ziehen vom Anfang bis zum Ende Endstand = gemerkter Stand → kein reselect.
    // Mausbewegung OHNE Taste bei noch gehaltenem Zustand = das mouseup ging verloren (Release-Audit run-13 a-4, Rückschritt durch selLast): wie ein Loslassen
    // behandeln — sonst überlebte selLast, und jeder spätere Tastendruck bei leerer Markierung meldete den alten Stand mit peek (PRIMARY-Lesen am fremden Besitzer)
    document.addEventListener('mousemove',ev=>{ if(ev.buttons&1){ if(selHeld&&!selDrag) selAtDown=selKeyAt(document.activeElement); selDrag=true; }
      else if(selHeld){ selHeld=false; selDrag=false; onSel(false,false); selAtDown=[[],[]]; selLast=null; } },true);
    document.addEventListener('mouseup',ev=>{ const pk=ev.button===0&&selDrag&&selMoved(); if(pk) reselect(); if(ev.button===0){ selDrag=false; selHeld=false; } onSel(pk); if(ev.button===0){ selAtDown=[[],[]]; selLast=null; } });
    // Ziehen-und-Ablegen einer Markierung schluckt das mouseup: drückt man auf den TOTP-Schlüssel (.secret-box, user-select:all markiert schon beim Drücken
    // alles) und bewegt die Maus, startet Chromium ein Ziehen — der Schlüssel lag ungemeldet in PRIMARY, auch nach Frist und Sperre (v1.14, Querfund
    // Alien Pass v1.22 run-12 c-2, in der Hülle gemessen: verify-desktop „Ziehen aus dem TOTP-Schlüssel“)
    document.addEventListener('dragstart',()=>{ const m=selHeld&&selMoved(); selHeld=false; selDrag=false; onSel(m); selAtDown=[[],[]]; selLast=null; });
    // Strg+A: Wer Strg VOR dem A loslässt, schickt ein keyup von „a“ ohne ctrlKey — die ganze Markierung blieb ungemeldet und ohne Frist in PRIMARY,
    // auch über die Sperre (Release-Audit v1.9 Runde 1, Befund a-1; v1.9 lässt Strg+A zudem im Dialog durch). Deshalb merkt sich das Capture-keydown
    // ein Strg+A, und das nächste keyup (egal welcher Taste) meldet.
    let selAllUp=false;
    // Strg+A auch am Tastencode 65: bei nicht-lateinischer Belegung ist ev.key „ф“/„α“, Chromium markiert trotzdem (Alien Pass Audit run-11 a-1/b-1)
    document.addEventListener('keyup',ev=>{ if(selAllUp||ev.shiftKey||ev.key==='Shift'||((ev.ctrlKey||ev.metaKey)&&((ev.key||'').toLowerCase()==='a'||ev.keyCode===65))){ selAllUp=false; onSel(); } });
    flushSelAll=()=>{ if(selAllUp){ selAllUp=false; onSel(); } };
    // Rückgängig/Wiederholen holt in einem Eingabefeld eine überschriebene Markierung zurück, und Chromium legt sie in PRIMARY — ohne Taste, die sie meldet
    // (gemessen 09.10.2026 in der echten Hülle, Electron 44.7.0: Titelfeld, Markierung per Umschalt+Pfeil, überschrieben, Strg+Z → wieder in PRIMARY, Frist
    // und Sperre kannten sie nicht; Release-Audit v1.9 Runde 2 a2-1, seit v1.7). Beim input steht die Auswahl schon.
    // Nur das fokussierte Feld: ein „Rückgängig“ ohne Wirkung in einem versteckten Feld meldete sonst dessen alte Rest-Markierung (R3a-3).
    document.addEventListener('input',ev=>{ const a=ev.target, t=ev.inputType;
      if((t==='historyUndo'||t==='historyRedo')&&a&&a===document.activeElement&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA')&&typeof a.selectionStart==='number') report(a.value.substring(a.selectionStart,a.selectionEnd),a); });
    // Fokus in ein Feld (Tab, focus()/select(), Rückkehr aus dem Dialog) kann dessen ganzen Inhalt markieren — Chromium legt ihn auch aus type=password in PRIMARY
    // (Alien Pass v1.18, Release-Audit B-1). Nach JEDER Fokusbewegung melden, nicht erst beim Loslassen von Tab: gehaltenes Tab wanderte sonst auf einen
    // Knopf weiter (keyup dort → nichts zu melden), und Weitertippen vor dem Loslassen hob die Markierung auf, bevor sie gemeldet war (Pass-Audit Runde 2).
    // Im Timer direkt vom Feld lesen (ein Feld behält seine Markierung nach dem Blur): wandert der Fokus vor dem Timer schon weiter, wird trotzdem gemeldet,
    // und der Timer des nächsten Feldes überschreibt den Hash in der richtigen Reihenfolge. Nur Textfelder (Kästchen/Regler haben kein selectionStart).
    document.addEventListener('focusin',ev=>{ const a=ev.target; if(!a||(a.tagName!=='INPUT'&&a.tagName!=='TEXTAREA')||typeof a.selectionStart!=='number') return;
      setTimeout(()=>{ try{ report(a.value.substring(a.selectionStart,a.selectionEnd),a); }catch(_){} },0); });
    // Vor jeder Taste synchron (Capture, vor der Standardaktion): Weitertippen klappt die Markierung zusammen, PRIMARY behält sie aber — Blink zieht Eingaben
    // dem Timer vor, bei Auto-Type kam die Taste sonst vor der focusin-Meldung (Pass-Audit Runde 3)
    // Strg+F ebenso: deskKey markiert per select() den Suchbegriff, Chromium legt ihn in PRIMARY — im schon fokussierten Suchfeld ohne focusin (R3a-2)
    document.addEventListener('keydown',ev=>{ if((ev.ctrlKey||ev.metaKey)&&(/^[af]$/.test((ev.key||'').toLowerCase())||ev.keyCode===65)) selAllUp=true; onSel(); },true);
  }
  const BIO = (isNative && CAP.Plugins && CAP.Plugins.Biometric) ? CAP.Plugins.Biometric : null;   // Fingerabdruck-Plugin (patch-hardening.mjs), Web: kein Slot
  const SEC = (isNative && CAP.Plugins && CAP.Plugins.SecureScreen) ? CAP.Plugins.SecureScreen : null;   // FLAG_SECURE zur Laufzeit (patch-hardening.mjs)
  async function nativeSaveAndShare(name, content, dir, shareText, onWritten){
    const FS=CAP.Plugins&&CAP.Plugins.Filesystem; if(!FS) throw new Error('Filesystem-Plugin fehlt');
    const w=await FS.writeFile({path:name, data:content, directory:dir||'DOCUMENTS', encoding:'utf8', recursive:true});
    if(onWritten) await onWritten();                                   // nach dem Schreiben, VOR dem Teilen-Blatt (v1.15, A3); darf nicht werfen
    try{ const SH=CAP.Plugins&&CAP.Plugins.Share; if(SH) await SH.share({title:name, text:shareText||'Alien Notes Backup', url:w.uri}); }catch(_){}
    return w.uri;
  }
  function downloadFile(name, content, type){ const blob=new Blob([content],{type:type||'application/octet-stream'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000); }
  function renderBackupMsg(){ const m=$('bk-msg'); const lb=VAULT&&VAULT.meta.lastBackup; m.textContent=lb?tr('bk.last',{d:fmtDate(lb)}):''; }
  async function exportVault(){
    if(!VAULT||exportVault._busy) return; exportVault._busy=true;
    try{
      // Erst persistieren, dann lesen: sonst exportiert die Datei den Stand VOR dem Aufräumen beim Entsperren (Audit run-5 #3).
      try{ await persist(); }catch(e){ if(e&&e.locked) return; if(DESK){ $('bk-msg').textContent=tr('bk.failed',{e:String(e&&e.message||e)}); return; } }
      let raw; try{ raw=await vaultGet(); }catch(_){ $('bk-msg').textContent=tr('err.storeRead'); return; }
      const name='alien-notes-'+new Date().toISOString().slice(0,10)+'.notes';
      // Erst die Datei schreiben — der Backup-Stempel darf nur nach Erfolg gesetzt werden. Android: Erfolg = Datei in DOCUMENTS geschrieben, der Stempel kommt
      // VOR dem Teilen-Blatt (v1.15, Querfund Alien Pass v1.23 Gerätetest A3, verify-v115 A3): bei „Sperren im Hintergrund: sofort“ sperrte das Blatt die App, der
      // Stempel danach fand keine Notizen mehr — „Letztes Backup“ blieb alt, die Erinnerung kam immer wieder. Ein abgebrochenes Teilen zählte schon vorher als
      // Backup (die Datei liegt in Dokumente). Nur der CACHE-Weg (ältere Androids: die Datei verlässt die App nur über das Teilen) stempelt danach.
      const stamp=async()=>{ try{ if(!VAULT) return;
          const before={lastBackup:VAULT.meta.lastBackup,lastBackupCount:VAULT.meta.lastBackupCount};
          VAULT.meta.lastBackup=nowIso(); VAULT.meta.lastBackupCount=VAULT.entries.length;
          try{ await persist(); }catch(e){ if(!(e&&e.locked)&&VAULT) Object.assign(VAULT.meta,before); }
          renderBackupHint(); }catch(_){} };
      let stamped=false;
      try{ if(isNative){
             try{ await nativeSaveAndShare(name, raw, 'DOCUMENTS', 'Alien Notes Backup', async()=>{ stamped=true; await stamp(); }); $('bk-msg').textContent=tr('bk.doneNative',{n:name}); }
             catch(e1){ if(stamped) return; await nativeSaveAndShare(name, raw, 'CACHE', 'Alien Notes Backup'); $('bk-msg').textContent=tr('bk.doneShare',{n:name}); }
           } else if(DESK){ const n=await DESK.saveBackup(name, raw); if(!n){ $('bk-msg').textContent=''; return; } $('bk-msg').textContent=tr('bk.done',{n}); }
           else { downloadFile(name, raw, 'application/octet-stream'); $('bk-msg').textContent=tr('bk.done',{n:name}); }
           if(raw.length>MAX_FILE_BYTES) $('bk-msg').append(' ',el('span','sym-warn',tr('bk.tooBig',{m:MAX_FILE_BYTES/1048576}))); }   // ehrlich: ein Backup über 20 MB nimmt kein Import an (Audit run-1b)
      catch(e){ $('bk-msg').textContent=tr('bk.failed',{e:String(e&&e.message||e)}); return; }
      if(!VAULT||stamped) return;
      await stamp();
    }finally{ exportVault._busy=false; }
  }
  // Nachgeholter Import (aus Alien Pass v1.10, Gerätetest 26.09.2026): der Datei-Picker ist eine fremde Android-Activity — bei „Sperren im Hintergrund:
  // sofort“ sperrt die App beim Öffnen des Pickers, die Datei kam bisher in eine gesperrte App und wurde STILL verworfen (Import unmöglich). Jetzt: nur
  // den Dateiverweis merken (Handle, kein Inhalt; nichts wird gelesen, solange die App zu ist), Toast auf dem Sperrbildschirm, nach dem Entsperren
  // (enterApp) im Sicherung-Tab denselben Handler mit derselben Datei aufrufen. Verfällt nach PENDING_FILE_MS ohne Entsperren. Die Sperr-Regel selbst
  // bleibt unangetastet — bewusst KEINE Schonfrist mit offenem Schlüssel im Hintergrund (Entscheidung Nutzer 26.09.2026). Gilt für `.notes` UND Standard-Notes.
  let pendingFile=null; const PENDING_FILE_MS=5*60000;
  function deferRef(id, f){ pendingFile={id, file:f, at:Date.now()}; toast(tr('imp.deferred'),{ms:8000}); }
  function deferFile(ev){ const t=ev&&ev.target, f=t&&t.files&&t.files[0]; if(!f||VAULT) return false;
    deferRef(t.id, f); try{ t.value=''; }catch(_){} return true; }
  // Review run-3 (26.09.2026): begann das Lesen offen und kam die Sperre vor onload (Strg+L, Idle, lockSaving-Fenster), landete bei .notes
  // pendingImport samt Passphrase-Feld in der gesperrten App, bei Standard Notes fiel die Datei still weg → beide onload-Zweige schieben dann auf.
  function runPendingFile(){ const p=pendingFile; pendingFile=null; if(!p||!VAULT) return;
    if(p.expired){ toast(tr('imp.expired'),{ms:8000}); return; }   // Frist beim Entsperren abgelaufen (enterApp, v1.16 R3-1)
    const fn=p.id==='vault-file'?importVault:p.id==='sn-file'?importSn:null; if(!fn) return;
    tab('backup'); fn({target:{id:p.id, files:[p.file], value:''}}); }
  function pickFile(id){ const n=$(id); if(n) n.click(); }
  function importVault(ev){
    const f=ev&&ev.target&&ev.target.files&&ev.target.files[0]; if(!f) return; if(!VAULT){ deferFile(ev); return; } const input=ev.target, session=VAULT; $('import-msg').textContent='';
    const r=new FileReader(); r.onerror=()=>{ $('import-msg').textContent=tr('bk.readErr'); input.value=''; };
    r.onload=()=>{ input.value=''; if(!VAULT){ deferRef('vault-file', f); return; } if(VAULT!==session){ $('import-msg').textContent=tr('imp.again'); return; }   // gesperrt und neu entsperrt: nichts in die nächste Sitzung tragen (run-9 #5), aber sagen (Diff-Review v1.5 #3)
      try{ pendingImport=parseFile(String(r.result)); }catch(e){ pendingImport=null; $('import-msg').textContent=fileErrMsg(e); return; }
      show('import-pass-box'); setTimeout(()=>$('import-pass').focus(),80); };
    if(f.size>MAX_FILE_BYTES){ $('import-msg').textContent=tr('err.fileLarge'); input.value=''; return; }
    r.readAsText(f);
  }
  function cancelImport(){ pendingImport=null; $('import-pass').value=''; hide('import-pass-box'); }
  async function doImportVault(){
    if(doImportVault._busy||!pendingImport||!VAULT) return; const f=pendingImport;
    if(!$('import-pass').value){ $('import-msg').textContent=tr('err.passEmpty'); return; }   // leer: weder Rückfrage noch Ableitung (v1.16, wie Alien Pass v1.25 run-14 E-2)
    if(f.kdf.m>KDF_CONFIRM_M){ if(!(await ask(tr('confirm.bigKdf',{m:Math.round(f.kdf.m/1024)}),{ok:'dlg.tryAnyway'}))) return;
      if(doImportVault._busy||pendingImport!==f||!VAULT) return; }   // während der Rückfrage gesperrt oder andere Datei gewählt
    // während der Rückfrage versteckt (clearGateInputs leert das Feld): nicht mit leerem Wert ableiten, sonst hieß es „Falsche Passphrase oder beschädigte Datei.“ (v1.16, Pass v1.25 run-14 c-3)
    if(!$('import-pass').value){ $('import-msg').textContent=tr('err.passEmpty'); return; }
    const btn=$('import-btn'), orig=btn.textContent; doImportVault._busy=true; btn.disabled=true; btn.textContent=tr('busy.decrypting');
    try{
      let incoming;
      try{ const kek=await deriveKek(passBytes($('import-pass').value), f.kdf); const dek=await unwrapDek(f.wrap,kek,f.kdf,false); const obj=await decryptBody(f.body,dek,f.kdf); if(!VAULT||!DEK||pendingImport!==f) return; incoming=sanitizeVault(obj).entries; }
      catch(e){ if(pendingImport!==f) return; $('import-pass').value=''; if(VAULT) $('import-msg').textContent=contentErr(e)?contentMsg(e):tr('bk.mergeFail'); return; }
      if(!VAULT||!DEK||pendingImport!==f) return;                // während des Argon2-Laufs gesperrt (auch: gesperrt und neu entsperrt, lock() nullt pendingImport) → sauber abbrechen (Alien Pass v1.15)
      if(editing) doneEditor();                                  // offener Editor (Nutzer war während Argon2 unterwegs) würde nach dem Merge den alten Stand zurückschreiben (Audit run-1 #3)
      incoming=shapeIncoming(VAULT.entries, incoming);          // Papierkorb-Inhalt bleibt gerätelokal, fremde Marken verdrängen keine eigenen (Audit run-5)
      const before=VAULT.entries.slice(); const m=mergeEntries(VAULT.entries, incoming);
      if(liveCount(m.entries)>MAX_ENTRIES){ $('import-msg').textContent=tr('err.tooMany'); return; }
      VAULT.entries=m.entries;
      try{ await persist(); if(!VAULT) return; $('import-msg').textContent=tr('bk.merged',{a:m.added,u:m.updated,d:m.deleted,t:m.tombstonesIn})+(m.wiped?' '+tr('bk.wiped',{n:m.wiped}):''); cancelImport(); renderList(); }
      catch(e){ if(!(e&&e.locked)&&VAULT){ VAULT.entries=before; $('import-msg').replaceChildren(el('span','sym-warn',e&&e.fileFull?tr('err.fileFull',{m:MAX_FILE_BYTES/1048576}):tr('err.saveFailed'))); } }
    }finally{ doImportVault._busy=false; btn.disabled=false; btn.textContent=orig; }
  }


  /* ---------- Standard-Notes-Import (v1.1): entschlüsseltes Backup → snImport() (rein) → Rückfrage mit Zusammenfassung → Merge wie beim Backup ---------- */
  function snErrMsg(e){ const c=e&&e.message; return tr(c==='snencrypted'?'sn.errEncrypted':c==='snformat'?'sn.errFormat':c==='zipnosn'?'sn.errZipNoSn':c==='zipunsupported'?'sn.errZipUnsupported'
    :c==='toolarge'?'err.fileLarge':c==='zipenc'||c==='zip64'||c==='zipmulti'||c==='zipmethod'||c==='zipbad'?'sn.errZipBad':'sn.errJson'); }
  // ZIP-Eintrag entpacken: DecompressionStream('deflate-raw') des Browsers (WebView ab Chromium 103), Deckel MAX_FILE_BYTES beim Lesen — nie mehr in den RAM als erlaubt
  async function zipInflate(part){ if(!part.deflated) return part.data; if(typeof DecompressionStream!=='function') throw new Error('zipunsupported');
    let ds; try{ ds=new DecompressionStream('deflate-raw'); }catch(_){ throw new Error('zipunsupported'); }
    const rd=new Blob([part.data]).stream().pipeThrough(ds).getReader(); const chunks=[]; let n=0;
    for(;;){ const {done,value}=await rd.read(); if(done) break; n+=value.byteLength; if(n>MAX_FILE_BYTES){ try{ await rd.cancel(); }catch(_){} throw new Error('toolarge'); } chunks.push(value); }
    const out=new Uint8Array(n); let o=0; for(const c of chunks){ out.set(c,o); o+=c.byteLength; } return out; }
  function importSn(ev){
    const f=ev&&ev.target&&ev.target.files&&ev.target.files[0]; if(!f) return; if(!VAULT){ deferFile(ev); return; } const input=ev.target, session=VAULT; $('sn-msg').textContent='';
    if(f.size>2*MAX_FILE_BYTES){ $('sn-msg').textContent=tr('err.fileLarge'); input.value=''; return; }   // ZIP darf doppelt so groß sein (Items/ ist eine Zweitkopie), der entpackte Eintrag bleibt bei 20 MB
    const r=new FileReader(); r.onerror=()=>{ $('sn-msg').textContent=tr('bk.readErr'); input.value=''; };
    r.onload=async()=>{ input.value=''; if(!VAULT){ deferRef('sn-file', f); return; } if(VAULT!==session){ $('sn-msg').textContent=tr('imp.again'); return; } if(importSn._busy) return; let res;   // neue Sitzung: verwerfen (run-9 #5), mit Hinweis (Diff-Review v1.5 #3)
      try{ let u8=new Uint8Array(r.result);
        if(u8.length>=4&&u8[0]===0x50&&u8[1]===0x4b&&u8[2]===3&&u8[3]===4){ const part=zipSlice(u8, zipFindSn(u8), MAX_FILE_BYTES); u8=await zipInflate(part); if(!VAULT){ deferRef('sn-file', f); return; } if(VAULT!==session){ $('sn-msg').textContent=tr('imp.again'); return; } if(importSn._busy) return; }   // während des Entpackens gesperrt: aufschieben wie oben
        else if(u8.length>MAX_FILE_BYTES) throw new Error('toolarge');
        res=snImport(new TextDecoder('utf-8').decode(u8),{trashBudget:Math.max(0,MAX_TRASH-trash().length)}); }
      catch(e){ if(VAULT) $('sn-msg').textContent=snErrMsg(e); return; }
      snConfirm(res, session); };
    r.readAsArrayBuffer(f);
  }
  async function snConfirm(res, session){
    if(!VAULT||VAULT!==session||importSn._busy) return; const s=res.stats, sk=s.skipped;
    const ids=new Set(VAULT.entries.map(e=>e.id)), live=new Set(VAULT.entries.filter(e=>!e.deleted).map(dupKey));
    const fresh=res.entries.filter(e=>ids.has(e.id)||e.deleted||!live.has(dupKey(e)));   // gleicher Inhalt unter anderer ID = Dublette; gleiche ID = Re-Import, der Merge entscheidet
    const dupes=res.entries.length-fresh.length, known=fresh.filter(e=>ids.has(e.id)).length;
    const newLive=fresh.filter(e=>!e.deleted&&!ids.has(e.id)).length, newTrash=fresh.filter(e=>e.deleted&&!ids.has(e.id)).length;
    const parts=[fresh.length?tr('sn.take',{n:newLive,t:newTrash})+(known?' '+tr('sn.known',{n:known}):''):tr('sn.nothing')];
    const skip=[]; if(sk.auth) skip.push(tr('sn.skipAuth',{n:sk.auth})); if(sk.sheet) skip.push(tr('sn.skipSheet',{n:sk.sheet})); if(dupes) skip.push(tr('sn.skipDupes',{n:dupes}));
    if(s.trashOver) skip.push(tr('sn.trashOver',{n:s.trashOver,m:MAX_TRASH})); const o=sk.files+sk.other+sk.encrypted+sk.deleted+sk.empty; if(o) skip.push(tr('sn.skipOther',{n:o}));
    if(skip.length) parts.push(tr('sn.skipped')+' '+skip.join(', ')+'.');
    const chg=[]; if(s.capped.body) chg.push(tr('sn.capBody',{n:s.capped.body,k:CAPS.body/1000})); if(s.capped.items||s.capped.item) chg.push(tr('sn.capItems',{n:s.capped.items+s.capped.item,m:ITEMS_MAX,c:CAPS.item}));
    if(s.lost.tables) chg.push(tr('sn.lostTables',{n:s.lost.tables})); const li=s.lost.images+s.lost.files+s.lost.embeds; if(li) chg.push(tr('sn.lostImages',{n:li})); if(s.archived) chg.push(tr('sn.archived',{n:s.archived}));
    if(chg.length) parts.push(tr('sn.changed')+' '+chg.join(', ')+'.');
    if(!fresh.length){ $('sn-msg').textContent=parts.join(' '); return; }
    parts.push(tr('sn.hint'));
    const yes=await ask(parts.join('\n\n'),{ok:'dlg.import'}); if(!yes||!VAULT||!DEK||VAULT!==session||importSn._busy) return;   // während der Rückfrage gesperrt (auch: gesperrt und neu entsperrt)?
    importSn._busy=true;
    try{
      if(editing) doneEditor();                                  // offener Editor würde nach dem Merge den alten Stand zurückschreiben (wie doImportVault)
      const before=VAULT.entries.slice(); const m=mergeEntries(VAULT.entries, fresh);
      if(liveCount(m.entries)>MAX_ENTRIES){ $('sn-msg').textContent=tr('err.tooMany'); return; }
      VAULT.entries=m.entries;
      try{ await persist(); if(!VAULT) return; $('sn-msg').textContent=tr('sn.done',{a:m.added,u:m.updated,t:newTrash}); renderList(); toast(tr('sn.doneToast')); }
      catch(e){ if(!(e&&e.locked)&&VAULT){ VAULT.entries=before; $('sn-msg').replaceChildren(el('span','sym-warn',e&&e.fileFull?tr('err.fileFull',{m:MAX_FILE_BYTES/1048576}):tr('err.saveFailed'))); } }
    }finally{ importSn._busy=false; }
  }

  /* ---------- Aegis-Hürde (TOTP beim Entsperren) — Einrichtung ohne QR: Schlüssel oder otpauth-Link kopieren, Code bestätigen ---------- */
  function totpStart(){
    if(!VAULT) return; pendingSecret=base32Encode(rand(20));
    pendingOtpauth=`otpauth://totp/Alien-Notes:Notizen?secret=${pendingSecret}&issuer=Alien-Notes&algorithm=SHA1&digits=6&period=30`;
    $('totp-secret').textContent=pendingSecret;
    hide('totp-off'); show('totp-setup'); hide('totp-on'); $('totp-verify').value=''; err('totp-setup-err'); setTimeout(()=>$('totp-verify').focus(),80);
  }
  function copySecret(){ if(pendingSecret) copyText(pendingSecret,'what.secret'); }
  function copyOtpauth(){ if(pendingOtpauth) copyText(pendingOtpauth,'what.otpauth'); }
  async function totpConfirm(){
    if(!VAULT||!pendingSecret||totpConfirm._busy) return; err('totp-setup-err'); totpConfirm._busy=true;
    try{
      const t=normalizeTotp(pendingSecret); const code=$('totp-verify').value.trim();
      if(!/^\d{6}$/.test(code)||!(await totpValid(t, code))) return err('totp-setup-err',tr('err.totpSetupBad'));
      if(!VAULT) return; const before=VAULT.totp; VAULT.totp=t;
      try{ await persist(); }catch(e){ if(!(e&&e.locked)&&VAULT) VAULT.totp=before; return; }
      pendingSecret=null; pendingOtpauth=''; $('totp-verify').value=''; $('totp-secret').textContent=''; renderSettings(); toast(tr('toast.totpOn'));
    }finally{ totpConfirm._busy=false; }
  }
  function totpCancel(){ pendingSecret=null; pendingOtpauth=''; $('totp-verify').value=''; $('totp-secret').textContent=''; renderSettings(); }
  async function totpDisable(){ if(!VAULT||!VAULT.totp||!(await ask(tr('confirm.totpDisable'),{ok:'dlg.disable'}))) return; if(!VAULT||!VAULT.totp) return; const before=VAULT.totp; VAULT.totp=null; try{ await persist(); }catch(e){ if(!(e&&e.locked)&&VAULT) VAULT.totp=before; return; } renderSettings(); toast(tr('toast.totpOff')); }

  /* ---------- Fingerabdruck-Entsperren (nur Android-App) — wortgleich Alien Pass v1.8, Invarianten in BIO-INVARIANTEN.md dort ----------
     Der DEK wird zusätzlich unter einem 32-Byte-Zufallsschlüssel verpackt (Rolle 'bio', Blob in localStorage, nie in der .notes-Datei).
     Den Zufallsschlüssel verwahrt der Android-Keystore, gebunden an einen starken Fingerabdruck (Freigabe pro Nutzung; ein neu
     eingerichteter Fingerabdruck macht ihn ungültig). Nach einem Neustart verweigert das Plugin den Keystore-Teil (außer keep): Passphrase-Pflicht,
     danach wird der Slot mit frischem Zufall neu bewaffnet. Ehrlich: Regel im Code, keine kryptografische Garantie — siehe Hilfe. */
  const BIO_KEY='ai-notes-bio', BIO_REARM_KEY='ai-notes-bio-rearm', BIO_HOLD_KEY='ai-notes-bio-hold';   // Marker (keine Geheimnisse): Neu-Bewaffnung nach Neustart / bewusster Riegel
  // bioGen ist die Generation ALLER Pforten: jede Sperre und jeder Passphrase-Wechsel erhöht sie, jede laufende Pforte pinnt sie vor dem
  // ersten await und verwirft ihr Ergebnis, wenn sie sich geändert hat. bioKeep ist NUR Anzeige: die Wahrheit steht im Slot des Plugins.
  let bioArmed=false, bioNeedsRearm=false, bioRearmDek=null, bioAuto=true, bioKeep=false, bioMismatch=false, bioInval=false;   // bioMismatch: Knopf nur wegen wrapMismatch aus (Z2, v1.15); bioInval: letzte Antwort des Plugins war 'invalidated' (nur RAM, v1.16, Tresor-Audit run-13 R2b-1)
  function bioBlob(){ try{ return parseBioBlob(localStorage.getItem(BIO_KEY)); }catch(_){ return null; } }
  // KDF-Kopf in einen alten Blob (bis 1.13, ohne k) nachtragen, sobald ein Auspacken den Kopf bestätigt hat (v1.14, Release-Audit run-12 a3-1): sonst bekam ein
  // keep-Slot k nie und ein normaler erst beim Neu-Bewaffnen nach einem Neustart — bis dahin löschte ein veränderter Kopf den Slot wie vor a2-1. Nur Kopfdaten.
  function bioAddK(kdf, w){ try{ const raw=localStorage.getItem(BIO_KEY), o=JSON.parse(raw); if(!o||o.k!=null||o.w!==w||!parseBioBlob(raw)) return;
      o.k=dec.decode(aad(kdf,'wrap')); const t=JSON.stringify(o); if(parseBioBlob(t)) localStorage.setItem(BIO_KEY,t); }catch(_){} }
  function bioMarker(){ try{ return localStorage.getItem(BIO_REARM_KEY)==='1'; }catch(_){ return false; } }
  function setBioMarker(on){ try{ if(on) localStorage.setItem(BIO_REARM_KEY,'1'); else localStorage.removeItem(BIO_REARM_KEY); }catch(_){} }
  // Riegel: „Jetzt sperren“ = bewusst gesperrt → beim nächsten Start nur die Passphrase (kein Knopf, kein Prompt); Schlüsselmaterial bleibt.
  function bioHold(){ try{ return localStorage.getItem(BIO_HOLD_KEY)==='1'; }catch(_){ return false; } }
  function setBioHold(on){ try{ if(on) localStorage.setItem(BIO_HOLD_KEY,'1'); else localStorage.removeItem(BIO_HOLD_KEY); }catch(_){} }
  function bioMsg(t){ const n=$('bio-msg'); if(!n) return; n.textContent=t||''; n.classList.toggle('hidden',!t); }
  // Warnung „neuer Fingerabdruck im System“: bleibt stehen, bis der Nutzer sie liest oder bewusst neu aktiviert (ein Toast ging im Gerätetest unter)
  const BIO_ALERT_KEY='ai-notes-bio-alert';
  function bioAlert(){ try{ return localStorage.getItem(BIO_ALERT_KEY)==='1'; }catch(_){ return false; } }
  let bioAlertSeq=0;   // zählt jedes Setzen der Warnung: bioArm erkennt damit eine Warnung, die WÄHREND seines Dialogs neu entstand (v1.16, wie Tresor v3.13)
  function setBioAlert(on){ if(on) bioAlertSeq++; try{ if(on) localStorage.setItem(BIO_ALERT_KEY,'1'); else localStorage.removeItem(BIO_ALERT_KEY); }catch(_){} if(VAULT){ renderBioAlert(); renderSettings(); } }
  // „Gelesen“: erst jetzt verwirft das Plugin seinen Nachweis (ungültige Kanarie samt Merker) — bis dahin meldet status() den neuen Finger bei jedem Start erneut,
  // auch nach hartem Beenden direkt nach der Meldung (v1.16, Tresor-Audit run-13 b-1; vorher löschte das Plugin den Nachweis schon beim Melden). Nie bei lebendem
  // Slot: forget() löscht auch ihn.
  function bioAlertOk(){ setBioAlert(false); if(BIO&&!bioPresent()&&!bioArm._busy){ bioInval=false; try{ BIO.forget().catch(()=>{}); }catch(_){} } }
  function renderBioAlert(){ const box=$('bio-alert-list'); if(!box) return; box.replaceChildren(); if(!VAULT||!bioAlert()) return;
    const w=el('div','warn sym-warn',tr('bio.alert')); w.style.marginBottom='12px'; const b=el('button','btn sm',tr('bio.alertOk')); b.dataset.action='bioAlertOk'; b.style.marginTop='8px';
    w.appendChild(el('br')); w.appendChild(b); box.appendChild(w); }
  // Eine laufende Passphrase-Pforte lässt den Fingerabdruck-Knopf ruhen; ein hängender Prompt friert die Passphrase NICHT ein (run-3, verify-bio [14]).
  function gateBusy(){ return !!(doUnlock._busy||doPin._busy||doBio._busy); }
  function renderBioGate(){ const b=$('bio-btn'); if(b){ b.classList.toggle('hidden',!bioArmed||bioHold()); b.disabled=!!(doUnlock._busy||doPin._busy); } const u=$('unlock-btn'); if(u&&!doUnlock._busy) u.disabled=!!doPin._busy; }   // Riegel: Knopf verborgen; Passphrase ruht nur während eines PIN-Argon2
  // Slot verwerfen: JS-Blob + Marker immer, Keystore-Teil auf Wunsch (bei ungültigem Schlüssel hat das Plugin ihn schon selbst gelöscht). bioGen++ lässt laufende
  // enroll/unlock verfallen. native=true → disable() = NUR der Slot, die Kanarie bleibt (v1.16, Querfund Privat-Projekt run-2 #5: sonst fiele ein neuer Finger, der nach
  // dem Deaktivieren registriert wird, beim nächsten Aktivieren nicht auf); all=true → forget() = Slot, Kanarie und ihr Merker — nur beim Löschen der Notizen auf
  // diesem Gerät und bei der Einrichtung ohne Notizen-Datei (vollständiger Neuanfang). Der Passphrase-Wechsel behält die Kanarie.
  function bioDrop(native, all){ bioClear(); bioGen++; if(native&&BIO){ try{ (all?BIO.forget():BIO.disable()).catch(()=>{}); }catch(_){} } renderBioGate(); }
  // nur die JS-Seite verwerfen, OHNE die Generation zu erhöhen: bioProbe, doBio und verspätete Antworten dürfen eine laufende Passphrase-Ableitung nicht still
  // verwerfen (v1.16, wie Alien Pass v1.25 / Tresor v3.13 N1 — bioGen++ ließ doUnlock das richtige Ergebnis ohne Meldung fallen)
  function bioClear(){ try{ localStorage.removeItem(BIO_KEY); }catch(_){} setBioMarker(false); setBioHold(false); bioArmed=false; bioNeedsRearm=false; bioRearmDek=null; bioKeep=false; bioMismatch=false; renderBioGate(); }
  function bioDisableNative(){ if(BIO){ try{ BIO.disable().catch(()=>{}); }catch(_){} } }   // nativer Slot weg, ebenfalls ohne bioGen++
  // „vorhanden“ = bewaffnet ODER JS-Blob ODER Neu-Einrichtungs-Marker (v1.16, Querfund Ausgaben-Tracker run-3 #4 / Tresor-Audit run-13 R2b-4): die Karte zeigt nie „aus“
  // ohne Deaktivieren-Knopf, solange ein Slot den nächsten Sperrbildschirm öffnen könnte (Sensor kurz nicht verfügbar, offene Neu-Einrichtung). Ein Blob, der nicht zur
  // offenen Datei passt (wrapMismatch), öffnet nie und zählt nicht.
  function bioPresent(){ if(bioArmed||bioMarker()) return true; const bb=bioBlob(); return !!bb&&(!WRAP||bioWrapOk(bb,WRAP,KDF)); }
  // Sperrbildschirm: nativen Zustand abgleichen. auto = Prompt sofort zeigen (nicht nach manuellem Sperren, nie im Hintergrund)
  async function bioProbe(auto){
    bioArmed=false; renderBioGate();
    if(!BIO){ if(bioBlob()||bioMarker()) bioDrop(false); return; }                     // Web-Build: kein Slot, Reste wegräumen
    const gen=bioGen, blob=bioBlob(), marker=bioMarker(); let braw=null; try{ braw=localStorage.getItem(BIO_KEY); }catch(_){}
    let st; try{ st=await BIO.status(); }catch(_){ st={enabled:false,reason:'error'}; }
    const reason=st&&st.reason;
    // Neue Registrierung im System schlägt Neustart: das Plugin prüft den Kanarien-Schlüssel VOR der Boot-Kennung. Kein automatisches Neu-Bewaffnen.
    // VOR dem Generations-Riegel (v1.16, Querfund Privat-Projekt run-2 #7 / Ausgaben-Tracker run-3 #11): das Plugin hat den Slot schon gelöscht; die Warnung kommt
    // sofort, auch wenn die Passphrase schneller war (die ungültige Kanarie meldet sich bis zur Bestätigung weiter). Den Blob nur verwerfen, wenn er noch der
    // abgefragte ist; bioClear statt bioDrop, siehe dort.
    if(reason==='invalidated'){ try{ if(localStorage.getItem(BIO_KEY)===braw||gen===bioGen) bioClear(); }catch(_){} bioInval=true; setBioAlert(true); if(gen===bioGen&&!DEK&&!pendingUnlock) bioMsg(tr('bio.reset')); return; }
    if(gen!==bioGen) return;
    if(st&&st.enabled) bioKeep=!!st.keep;   // nur Anzeige: gilt der Slot über einen Neustart hinaus? Auch aus einer Antwort nach der Passphrase (v1.16, Tresor-Audit run-13 b-9)
    // verspätetes 'reboot' bei offener Sitzung DERSELBEN Generation: nativ ist der Slot weg — Marker setzen, damit die nächste Passphrase neu einrichtet (v1.16, Querfund
    // Privat-Projekt run-2). Nach einer Sperre oder „Notizen löschen“ ist die Generation eine andere (sonst richtete der Marker für neue Notizen ungefragt ein).
    if(DEK||pendingUnlock){ if(reason==='reboot'){ try{ localStorage.removeItem(BIO_KEY); }catch(_){} setBioMarker(true); if(VAULT) renderSettings(); } return; }
    if(reason==='reboot'||(!blob&&marker&&reason==='none')){                             // Neustart: nativ ist der Slot schon weg; JS-Blob verwerfen, Marker + Kanarie bleiben
      if(blob||reason==='reboot') bioClear(); setBioMarker(true); bioNeedsRearm=true; bioMsg(tr('bio.afterReboot')); return; }   // die Kanarie muss den Neustart überleben
    if(!blob){ if(marker&&(reason==='unavailable'||reason==='error')){ bioNeedsRearm=true; bioMsg(tr('bio.afterReboot')); return; }   // Keystore gerade gestört: vorgemerkt lassen (v1.16, Tresor-Audit run-13 R2b-5)
      if(st&&st.enabled){ bioDisableNative();                                    // Keystore-Rest ohne JS-Blob: aufräumen
        // Marker noch da = eine Neu-Einrichtung ohne gespeicherten Blob (hart beendet zwischen enroll und dem Speichern): vorgemerkt lassen (v1.16, Tresor-Audit run-13 b-3)
        if(marker){ bioNeedsRearm=true; setBioHold(false); bioMsg(tr('bio.afterReboot')); return; } }
      setBioMarker(false); setBioHold(false); return; }
    if(st&&st.enabled&&bioHold()){ bioArmed=true; bioNeedsRearm=false; setBioMarker(false); renderBioGate(); bioMsg(tr('bio.held')); return; }   // Riegel: Slot gilt, aber kein Knopf, kein Prompt
    if(st&&st.enabled){ bioArmed=true; bioNeedsRearm=false; setBioMarker(false); renderBioGate(); if(auto&&!document.hidden) doBio(); return; }
    if(reason==='unavailable'||reason==='error'){ bioMsg(tr('bio.naNow')); return; }     // vorübergehend (Keystore beschäftigt): Slot behalten, Passphrase
    bioClear(); bioMsg(tr('bio.gone'));                                                   // Schlüssel weg: bewusst neu aktivieren. Ein neuer Finger meldet sich immer als 'invalidated'
  }
  // Slot (neu) bewaffnen: braucht einen EXTRAHIERBAREN DEK-Handle (WebCrypto-Objekt, nie Rohbytes), der danach fallen gelassen wird;
  // wrap bindet den Slot an den Passphrase-Slot der Datei (Ciphertext + IV). keep = „auch nach Neustart“: nur beim bewussten Aktivieren, nie beim Rearm.
  async function bioArm(dekX, kdf, wrap, rearm, keep, a0){
    // Ein Fingerabdruck-Dialog zur Zeit (v1.16, wie Tresor v3.13): ein zweiter Aufruf ließe den ersten offen. Eine Neu-Einrichtung bleibt über den Marker vorgemerkt.
    if(bioArm._busy||doBio._busy) return false;
    bioArm._busy=true;
    // hs: beim Start schon versteckt → jede Antwort gilt als Unterbrechung. al0/as0: Stand der Warnung beim Start (beim bewussten Aktivieren schon VOR dem ersten
    // Plugin-Aufruf gemerkt, a0): der Erfolg löscht nur eine Warnung, die der Nutzer vorher gesehen hat, nie eine, die während des Dialogs entstand.
    const gen=bioGen, hs=document.hidden?-1:hideSeq, secret=rand(32), wantKeep=!!keep&&!rearm, al0=a0?a0.al:bioAlert(), as0=a0?a0.as:bioAlertSeq;
    let braw=null; try{ braw=localStorage.getItem(BIO_KEY); }catch(_){}
    try{
      // Bewusst neu aktiviert, NACHDEM der Nutzer die Warnung gesehen hat: den nativen Nachweis verwerfen, sonst lehnte enroll() weiter ab (Tresor-Audit run-13 b-1). Nur
      // genau den gemeldeten (bioInval): nach einem abgebrochenen Versuch wacht schon eine neue Kanarie, ein weiterer neuer Finger muss wieder auffallen (R2b-1)
      if(!rearm&&al0&&bioAlertSeq===as0&&bioInval&&BIO){ bioInval=false; await BIO.forget(); }
      const key=await bioKey(secret); const blob=await wrapDek(dekX, key, kdf, 'bio'); const ser=serializeBioBlob(blob, wrap.ct, wrap.iv, kdf);
      // Das Plugin richtet nur mit gültigem Kanarien-Schlüssel ein (rearm:true ohne Kanarie und jedes Aktivieren bei ungültiger Kanarie → 'invalidated'; seit v1.16
      // ohne den Pass-Code 'nocanary': Notes hatte die Kanarie von Anfang an)
      // Sperre oder Passphrase-Wechsel während forget()/bioKey/wrapDek (run-14 b-2): enroll() gar nicht erst starten — sonst stand der Systemdialog „aktivieren“ über
      // dem Sperrbildschirm, aufgeräumt wurde erst nach dem Finger. Nativ ist noch nichts angelegt; Marker und Meldung wie im Zweig nach enroll()
      if(gen!==bioGen||!VAULT){ if(!rearm) setBioMarker(false); toast(tr('bio.aborted')); return false; }
      await BIO.enroll({secret:bufToB64(secret), rearm:!!rearm, keep:wantKeep, title:tr('bio.promptTitle'), subtitle:tr(rearm?'bio.promptRearm':'bio.promptEnroll'), negative:tr('btn.cancel')});
      // zwischendurch gesperrt / Passphrase gewechselt: den eben angelegten Slot nativ verwerfen. Den Marker einer Neu-Einrichtung NICHT löschen (v1.16): disable()
      // lässt die Kanarie stehen, die nächste Passphrase richtet neu ein; wer ihn inzwischen bewusst verworfen hat (bioDrop), bekommt ihn hier nicht zurück.
      if(gen!==bioGen||!VAULT){ bioDisableNative(); if(!rearm) setBioMarker(false); toast(tr('bio.aborted')); return false; }
      localStorage.setItem(BIO_KEY, ser); setBioMarker(false); bioArmed=true; bioNeedsRearm=false; bioKeep=wantKeep; if(!rearm&&al0&&bioAlertSeq===as0) setBioAlert(false); return true;   // bewusst neu aktiviert: die gesehene Warnung ist erledigt
    }catch(e){ const c=e&&e.message;
      // Antwort einer toten Sitzung (gesperrt, deaktiviert, Passphrase gewechselt, Notizen gelöscht; v1.16, Querfund Ausgaben-Tracker run-3 #11 / #7): NIE bioGen++ —
      // sonst verwürfe eine gleichzeitig laufende Passphrase-Ableitung ihr richtiges Ergebnis still. Das Plugin hat selbst aufgeräumt; endgültig ist nur 'invalidated'
      // (neuer Finger): bleibende Warnung, der Blob nur, wenn unverändert, und der Marker. Sonst gilt, was die Gegenseite gesetzt hat.
      if(gen!==bioGen||!VAULT){ if(c==='invalidated'){ try{ if(localStorage.getItem(BIO_KEY)===braw) localStorage.removeItem(BIO_KEY); }catch(_){} setBioMarker(false); bioNeedsRearm=false; bioInval=true; setBioAlert(true); } return false; }
      // Keystore vorübergehend nicht bereit ('unavailable'), Sensor nach Fehlversuchen gesperrt ('lockout') ODER unterbrochen ('interrupted': Ausschalttaste, Home,
      // Zeitablauf; 'cancel' bei versteckter App als zweite Schicht; Tresor-Audit run-13 b-4/b-5) ODER nicht bereit ('sensor', R2b-3): Neu-Einrichtung beim nächsten
      // Entsperren erneut versuchen — Kanarie und Marker bleiben. Nur der Knopf „Abbrechen“ bei sichtbarer App schaltet ab; 'error' kann dauerhaft sein und schaltet
      // mit Hinweis ab statt bei jedem Entsperren erneut zu scheitern (die Kanarie bleibt auch dann).
      const interrupted=c==='interrupted'||(c==='cancel'&&(hideSeq!==hs||document.hidden));
      if(rearm&&(c==='unavailable'||c==='lockout'||c==='sensor'||interrupted)){ bioArmed=false; setBioMarker(true); bioNeedsRearm=true; toast(tr(interrupted?'bio.pending':c==='lockout'?'bio.lockout':'bio.naNow'),interrupted?{ms:5000}:undefined); return false; }
      bioClear(); bioDisableNative(); if(c==='invalidated'){ bioInval=true; setBioAlert(true); }
      toast(tr(c==='invalidated'?(rearm?'bio.rearmRefused':'bio.enableRefused'):(c==='cancel'||interrupted)?'bio.cancelled':c==='lockout'?'bio.lockout':c==='sensor'?'bio.naNow':'bio.failed'), c==='invalidated'?{ms:8000}:undefined); return false; }
    finally{ secret.fill(0); bioArm._busy=false; }
  }
  // Sperrbildschirm: Fingerabdruck → Keystore gibt den Zufallsschlüssel heraus → DEK auspacken → gleicher Weg wie die Passphrase
  async function doBio(){
    if(doBio._busy||bioArm._busy||doUnlock._busy||doPin._busy||!BIO||!bioArmed||bioHold()||DEK||pendingUnlock) return; err('lock-err');   // Riegel: Passphrase-Pflicht; ein Dialog zur Zeit (v1.16)
    doBio._busy=true; renderBioGate(); renderPinGate();   // Riegel SOFORT, vor dem ersten await (vaultGet asynchron)
    const release=()=>{ doBio._busy=false; renderBioGate(); renderPinGate(); };
    let raw; try{ raw=await vaultGet(); }catch(_){ release(); return err('lock-err',tr('err.storeRead')); } if(!raw){ release(); return boot(); }
    let f; try{ f=parseFile(raw); }catch(e){ release(); return err('lock-err',fileErrMsg(e)); }
    const blob=bioBlob(); if(!blob){ release(); bioClear(); bioDisableNative(); return; }   // ohne Generationswechsel wie der catch unten (v1.16)
    if(!bioWrapOk(blob,f.wrap,f.kdf)){ bioArmed=false; bioMismatch=true; release(); return bioMsg(tr('bio.wrapMismatch')); }   // fremder/veränderter Passphrase-Slot (ct ODER iv): nie übernehmen, Blob behalten (Backup-Restore heilt)
    const gen=bioGen; let secret=null, h0=null, braw=null; try{ braw=localStorage.getItem(BIO_KEY); }catch(_){}
    try{
      const r=await BIO.unlock({title:tr('bio.promptTitle'), subtitle:tr('bio.promptUnlock'), negative:tr('bio.usePass')});
      h0=awayMark();                                                      // Wegzeit erst ab dem Fingerabdruck: ein lange offener Dialog ist kein Grund zu sperren (v1.16, wie Alien Pass v1.25)
      // RegExp-Statics direkt nach b64Bytes leeren (v1.15, Querfund Alien Pass v1.23 run-13 b-1, verify-v115 SB): im Inhaltsfehler-Zweig und beim späten Rücksprung
      // folgte keine RegExp mehr — das Keystore-Geheimnis stand in RegExp.input, der Slot blieb gültig (Geheimnis + Blob + heile Datei = DEK)
      secret=b64Bytes(r&&r.secret); /(?:)/.exec(''); if(!secret||secret.length!==32) throw new Error('invalid');
      const key=await bioKey(secret); secret.fill(0);
      const dek=await unwrapDek(blob, key, f.kdf, false, 'bio');
      if(!blob.k) bioAddK(f.kdf, blob.w);   // bio-AAD hat den Kopf bestätigt
      const obj=await decryptBody(f.body, dek, f.kdf);
      if(gen!==bioGen||DEK||pendingUnlock) return;                        // zwischendurch gesperrt oder anders entsperrt — VOR dem Aufbereiten (v1.15, Pass run-13 r2b-2)
      let v; try{ v=sanitizeVault(obj); }finally{ /(?:)/.exec(''); }   // Statics wie in doUnlock (run-13 a-1/a-3)
      if(v.totp){ pendingUnlock={dek, kdf:f.kdf, wrap:f.wrap, vault:v}; }
      else { DEK=dek; KDF=f.kdf; WRAP=f.wrap; VAULT=v; clearFails(); }
    }catch(e){
      const c=e&&e.message;
      // verspätet (gesperrt, Passphrase gewechselt): nur verwerfen, was nativ nichts ändert. invalidated/tampered hat das Plugin schon verarbeitet — die Warnung gilt
      // auch jetzt (v1.16, wie Tresor v3.13)
      if(gen!==bioGen){ if(c==='invalidated'||c==='tampered'){ try{ if(localStorage.getItem(BIO_KEY)===braw) localStorage.removeItem(BIO_KEY); }catch(_){} if(c==='invalidated') bioInval=true; setBioAlert(true); } return; }
      if(c==='cancel'||c==='interrupted') return; if(c==='lockout') return err('lock-err',tr('bio.lockout'));
      if(contentErr(e)) return err('lock-err',contentMsg(e));             // Schlüssel stimmte, der Inhalt nicht: Slot bleibt (v1.14)
      // Ab hier OHNE Generationswechsel aufräumen (v1.16, wie Alien Pass v1.25 / Tresor N1): bioDrop() ließe eine gleichzeitig laufende Passphrase-Ableitung ihr
      // richtiges Ergebnis still verwerfen
      if(c==='reboot'){ bioClear(); setBioMarker(true); bioNeedsRearm=true; return bioMsg(tr('bio.afterReboot')); }   // Slot hat unlock() selbst gelöscht, Kanarie bleibt
      if(c==='error'||c==='sensor'){ err('lock-err',tr('bio.naNow')); return; }   // Fehler bzw. Sensor nicht bereit: Slot bleibt nativ stehen → hier auch nichts löschen (N1, Tresor-Audit run-13 R2b-3)
      if(c==='tampered'){ bioClear(); setBioAlert(true); return bioMsg(tr('bio.tampered')); }   // GCM-Tag der Slot-Datei falsch: nie „vorübergehend“, kein automatisches Wipe
      if(c==='invalidated'){ bioInval=true; setBioAlert(true); }          // neuer Finger, während die App gesperrt im Hintergrund lag: bleibende Warnung
      bioClear(); if(c!=='invalidated'&&c!=='none') bioDisableNative(); return bioMsg(tr(c==='invalidated'?'bio.reset':'bio.gone'));   // ungültiger Schlüssel, alter/fremder Blob, Manipulation
    }finally{ doBio._busy=false; if(secret) secret.fill(0); renderBioGate(); renderPinGate(); }
    if(h0&&awayTooLong(h0)){ lock(); toast(tr('toast.autolocked')); return; }   // während des Auspackens zu lange weg: gleich wieder sperren (v1.16)
    afterGate();
  }
  // Einstellungen: aktivieren (Passphrase bestätigen → extrahierbarer DEK-Handle nur für das Verpacken) / deaktivieren
  async function bioEnable(){
    if(bioEnable._busy||!VAULT||!BIO) return; err('bio-err');
    if(changePass._busy) return err('bio-err',tr('bio.busy'));
    if(pinEnable._busy) return err('bio-err',tr('pin.busy'));
    const btn=$('bio-btn-on'), orig=btn.textContent; bioEnable._busy=true; btn.disabled=true; btn.textContent=tr('busy.checking');   // Guard VOR dem ersten await
    const a0={al:bioAlert(), as:bioAlertSeq};                              // Warnstand VOR dem ersten Plugin-Aufruf (v1.16): available() kann schon hinter einem hängenden status() warten
    try{
      let av; try{ av=await BIO.available(); }catch(_){ av={ok:false,reason:'error'}; }
      if(!av||!av.ok) return err('bio-err',tr(av&&av.reason==='noneEnrolled'?'bio.naEnrolled':(av&&(av.reason==='noHardware'||av.reason==='noStrong'))?'bio.naHardware':'bio.naNow'));
      const pass=$('bio-pass').value; if(!pass) return err('bio-err',tr('err.passEmpty'));   // leer: eigene Meldung, keine Ableitung (v1.16)
      let dekX; try{ const kek=await deriveKek(passBytes(pass), KDF); dekX=await unwrapDek(WRAP, kek, KDF, true); }catch(_){ return err('bio-err',tr('err.cpWrong')); }
      if(!VAULT||!DEK) return; $('bio-pass').value='';
      const keep=!!($('bio-keep')&&$('bio-keep').checked);   // Wahl gilt nur für DIESE Aktivierung; danach wieder ab Werk aus
      if(bioArm._busy||doBio._busy) return err('bio-err',tr('bio.busy'));   // noch ein Dialog offen: nicht still enden (v1.16, Tresor-Audit run-13 b-12)
      if(await bioArm(dekX, KDF, WRAP, false, keep, a0)){ toast(tr('bio.on')); const k=$('bio-keep'); if(k) k.checked=false; }
    }finally{ bioEnable._busy=false; btn.disabled=false; btn.textContent=orig; $('bio-pass').value=''; maskInputs('#bio-card'); renderSettings(); }
  }
  // bioPresent statt bioArmed (v1.16, Querfund Ausgaben-Tracker run-3 #4): auch ein Slot, den status() gerade nicht bestätigen konnte, bzw. eine offene Neu-Einrichtung lässt sich abschalten
  async function bioDisable(){ if(!VAULT||!bioPresent()||!(await ask(tr('confirm.bioDisable'),{ok:'dlg.disable',danger:true}))) return; if(!VAULT||!bioPresent()) return; bioDrop(true); toast(tr('bio.off')); renderSettings(); }


  /* ---------- Schnell-Entsperren per PIN (Alien Pass v1.8, RAM-Slot bis zum Beenden, nur Desktop sichtbar) — Invarianten in PIN-INVARIANTEN.md dort ----------
     Die PIN ersetzt nach einer Sperre INNERHALB derselben Programmlaufzeit die Passphrase. Sie schützt NIE die Datei auf der Platte,
     sondern nur eine Kopie des Datenschlüssels, die beim Sperren im Arbeitsspeicher bleibt — unter einem PIN-abgeleiteten Argon2id-Schlüssel
     verpackt (AAD-Rolle 'pin', an m/t/p/Salz der DATEI gebunden wie der Fingerabdruck-Slot). Der Slot lebt AUSSCHLIESSLICH in dieser Closure:
     nie in localStorage, nie über die Desktop-Brücke, nie serialisiert, nie im Backup. Beenden der App = Kopie weg. Drei Fehlversuche verwerfen sie. */
  const PIN_MIN=6, PIN_MAX=12, PIN_TRIES=3, PIN_RE=/^\d{6,12}$/;
  const PIN_MAX_AGE=24*3600*1000;   // feste Grenze ohne Einstellung (Audit run-8): ein Desktop-Fenster bleibt sonst wochenlang offen
  let PIN=null, pinHold=false;   // {blob:{iv,ct}, pkdf, w, at, tries} — NUR RAM. pinHold = Riegel nach „Jetzt sperren“/Strg+L
  function pinMsg(t){ const n=$('pin-msg'); if(!n) return; n.textContent=t||''; n.classList.toggle('hidden',!t); }
  function wipeSlot(s){ try{ s.blob.iv.fill(0); s.blob.ct.fill(0); s.pkdf.salt.fill(0); }catch(_){} }
  function pinExpired(){ return !!PIN&&Date.now()-PIN.at>PIN_MAX_AGE; }
  function renderPinGate(){
    if(pinExpired()){ const s=PIN; PIN=null; pinHold=false; if(!doPin._busy) wipeSlot(s); if(!DEK&&!pendingUnlock) err('lock-err',tr('pin.expired')); if(VAULT) renderSettings(); }
    const box=$('pin-box'); if(box) box.classList.toggle('hidden',!(PIN&&!pinHold)); const b=$('pin-btn'); if(b) b.disabled=gateBusy(); }
  function pinDrop(){ const s=PIN; PIN=null; pinHold=false; if(s&&!doPin._busy) wipeSlot(s); renderPinGate(); if(VAULT) renderSettings(); }
  async function doPin(){
    if(doPin._busy||doUnlock._busy||doBio._busy||DEK||pendingUnlock) return; renderPinGate(); if(!PIN||pinHold) return; err('lock-err'); pinMsg('');
    const pin=$('lock-pin').value;
    if(!PIN_RE.test(pin)){ $('lock-pin').value=''; maskInputs('#screen-lock'); return pinMsg(tr('pin.format',{a:PIN_MIN,b:PIN_MAX})); }   // kein Fehlversuch: die Eingabe war nie eine PIN
    /(?:)/.exec('');   // PIN_RE.test legte die PIN in RegExp.input; scheitert die Datei vor dem ersten b64Bytes, blieb sie samt Slot stehen (v1.15, Pass run-13 r2b-1, verify-v115 SP)
    // Wegzeit während Lesen und Ableitung wie in doUnlock (run-14 c-2; bei „sofort“ öffneten Minimieren und Wiederherstellen in der Ableitung die Notizen, und auf
    // Android wäre es Q3 ganz): Marke vor dem ersten await, Prüfung vor afterGate
    const hp=awayMark();
    // Riegel SOFORT, vor dem ersten await (vaultGet asynchron): Passphrase-/Fingerabdruck-Knopf solange aus
    const btn=$('pin-btn'), orig=btn.textContent; doPin._busy=true; btn.disabled=true; btn.textContent=tr('busy.decrypting'); renderBioGate();
    const release=()=>{ doPin._busy=false; btn.disabled=false; btn.textContent=orig; renderPinGate(); renderBioGate(); };
    let raw; try{ raw=await vaultGet(); }catch(_){ release(); $('lock-pin').value=''; maskInputs('#screen-lock'); return err('lock-err',tr('err.storeRead')); } if(!raw){ release(); return boot(); }
    let f; try{ f=parseFile(raw); }catch(e){ release(); $('lock-pin').value=''; maskInputs('#screen-lock'); return err('lock-err',fileErrMsg(e)); }
    // fremder/veränderter Passphrase-Slot oder KDF-Header: der RAM-Slot passt nicht mehr — verwerfen und ehrlich „Datei geändert“ melden (Audit run-8 #1/#10)
    if(!PIN||PIN.w!==wrapTag(f.kdf,f.wrap)){ release(); $('lock-pin').value=''; maskInputs('#screen-lock'); pinDrop(); return err('lock-err',tr('pin.fileChanged')); }
    const slot=PIN, gen=bioGen;
    try{
      const pkey=await deriveKek(passBytes(pin), slot.pkdf);
      const dek=await unwrapDek(slot.blob, pkey, f.kdf, false, 'pin');
      const obj=await decryptBody(f.body, dek, f.kdf);
      if(gen!==bioGen||DEK||pendingUnlock||PIN!==slot){ $('lock-pin').value=''; maskInputs('#screen-lock'); return; }   // eine andere Pforte war schneller oder der Slot ist verworfen — VOR dem Aufbereiten (v1.15, Pass run-13 r2b-2)
      let v; try{ v=sanitizeVault(obj); }finally{ /(?:)/.exec(''); }   // Statics wie in doUnlock (run-13 a-1/a-3)
      PIN.tries=0;
      if(v.totp){ pendingUnlock={dek, kdf:f.kdf, wrap:f.wrap, vault:v}; }   // Aegis-Hürde bleibt auch vor der PIN
      else { DEK=dek; KDF=f.kdf; WRAP=f.wrap; VAULT=v; clearFails(); }
    }catch(e){
      if(gen!==bioGen||DEK||pendingUnlock){ $('lock-pin').value=''; maskInputs('#screen-lock'); return; }
      $('lock-pin').value=''; maskInputs('#screen-lock');
      if(PIN!==slot) return;
      if(contentErr(e)) return err('lock-err',contentMsg(e));             // Schlüssel stimmte, der Inhalt nicht: kein PIN-Fehlversuch (v1.14)
      PIN.tries++;   // PIN-Fehlversuche zählen NICHT in die Passphrase-Bremse — sie sagen nichts über die Passphrase aus
      if(PIN.tries>=PIN_TRIES){ pinDrop(); return err('lock-err',tr('pin.dropped')); }
      return pinMsg(tr('pin.wrong',{n:PIN_TRIES-PIN.tries}));
    }finally{ doPin._busy=false; if(PIN!==slot) wipeSlot(slot); release(); }
    if(awayTooLong(hp)){ lock(); toast(tr('toast.autolocked')); return; }
    afterGate();
  }
  // Einstellungen: einrichten (Passphrase bestätigen → EINZIGER extrahierbarer DEK-Handle, nur zum Verpacken). Alle Prüfungen IM try,
  // damit das finally auf jedem Weg Felder leert und Augen schließt (Audit run-8 #2).
  async function pinEnable(){
    if(pinEnable._busy||!VAULT||!DEK) return; err('pin-err');
    if(changePass._busy||bioEnable._busy) return err('pin-err',tr('pin.busy'));
    const btn=$('pin-btn-on'), orig=btn.textContent; pinEnable._busy=true; btn.disabled=true; btn.textContent=tr('busy.checking');
    const gen=bioGen; let done=false;
    try{
      const p1=$('pin-new').value, p2=$('pin-rep').value, pass=$('pin-pass').value;
      if(!PIN_RE.test(p1)) return err('pin-err',tr('pin.format',{a:PIN_MIN,b:PIN_MAX}));
      /(?:)/.exec('');   // neue PIN nicht während des Argon2 der Passphrase in den Statics (v1.15, Pass run-13 r2b-1)
      if(p1!==p2) return err('pin-err',tr('pin.mismatch'));
      if(!pass) return err('pin-err',tr('err.passEmpty'));   // leer: eigene Meldung statt „Aktuelle Passphrase falsch.“ (v1.16, Pass v1.25 run-14 c-7)
      let dekX; try{ const kek=await deriveKek(passBytes(pass), KDF); dekX=await unwrapDek(WRAP, kek, KDF, true); }
      catch(_){ return err('pin-err',tr('err.cpWrong')); }
      if(gen!==bioGen||!VAULT||!DEK) return;
      const pkdf={m:KDF.m, t:KDF.t, p:KDF.p, salt:rand(16)};
      const pkey=await deriveKek(passBytes(p1), pkdf);
      if(gen!==bioGen||!VAULT||!DEK) return;
      const blob=await wrapDek(dekX, pkey, KDF, 'pin');
      if(gen!==bioGen||!VAULT||!DEK) return;
      PIN={blob, pkdf, w:wrapTag(KDF,WRAP), at:Date.now(), tries:0}; pinHold=false; done=true;
      toast(tr('pin.on'));
    }catch(_){ err('pin-err',tr('pin.failed')); }
    finally{ pinEnable._busy=false; btn.disabled=false; btn.textContent=orig; $('pin-new').value=$('pin-rep').value=$('pin-pass').value=''; maskInputs('#pin-card'); renderPinGate(); if(VAULT) renderSettings();
      if(!done&&(gen!==bioGen||!VAULT||!DEK)) toast(tr('pin.aborted')); }
  }
  async function pinDisable(){ if(!VAULT||!PIN||!(await ask(tr('confirm.pinDisable'),{ok:'dlg.discard'}))) return; if(!VAULT||!PIN) return; pinDrop(); toast(tr('pin.off')); }
  // Desktop-Tastatur: Strg+L sperren, Strg+F Suche, Strg+N neue Notiz, Strg+S Notiz fertig. Nur in der Hülle, nur entsperrt (Strg+L auch in der Wartestellung).
  function deskKey(ev){
    if(!DESK||!ev.ctrlKey||ev.altKey||ev.shiftKey||ev.metaKey) return false; const k=(ev.key||'').toLowerCase();
    if(k==='l'&&(DEK||pendingUnlock)){ lockNow(); return true; }
    // Strg+A übernimmt in der Hülle IMMER die App — Chromiums „Alles markieren“ läuft nie (a2-1, Release-Audit v1.10 run-8, gemessen 10.10.2026 in der echten
    // Hülle; Regel wie Alien Pass v1.21, dort Audit run-11). Außerhalb eines Textfelds (Fokus nirgends, Knopf, Kästchen, Notizzeile) markierte es die GANZE
    // Seite — Titel und Vorschau ALLER Notizen samt offener Notiz —, und Chromium legt das in PRIMARY, lesbar für jedes X11-Programm. Chromium markiert dort,
    // wo die AUSWAHL liegt, nicht wo der Fokus ist (Pass run-11 c-1): auch mit Fokus in einem Feld, leer ODER gefüllt, wenn keine Range darin liegt (Harness
    // gegen v1.10, Audit run-9 `mutanten*.log`; per Bedienung in Notes nicht nachgestellt) — darum keine Fallunterscheidung nach Chromiums Verhalten: immer sperren. Im GEFÜLLTEN Textfeld (Titel, Notiztext, Punkte, Suche, Dialog-, Passphrase-
    // und PIN-Felder) markiert die App das Feld selbst per select() — im keydown, also im Eingabeereignis, das PRIMARY erreicht. Ist eine Notiz in der
    // Markdown-Ansicht offen und liegt der Fokus in keinem Textfeld, markiert sie NUR die Ansicht (Entscheidung Nutzer 10.10.2026). Sonst nichts (leeres Feld,
    // Liste, Papierkorb, Einstellungen, Hilfe, gesperrt, Rückfrage). Ein gefülltes Feld wird immer markiert, auch hinter dem offenen Handbuch (per Tab
    // erreichbar, wird gemeldet) — eine Sperre dort sperrte auch das Feld einer Rückfrage über dem Handbuch (Audit run-9 a-3 → c-1, wieder wie Alien Pass). Erkannt am Tastencode 65 wie in Chromium, nicht nur am Zeichen (kyrillisch „ф“, griechisch „α“).
    if(k==='a'||ev.keyCode===65){ const a=document.activeElement, feld=a&&((a.tagName==='INPUT'&&typeof a.selectionStart==='number')||a.tagName==='TEXTAREA'), v=$('md-view');
      if(feld&&a.value.length>0) a.select();
      else if(!feld&&DEK&&editing&&mdMode==='view'&&!dlgResolve&&helpClosed()&&v&&!v.classList.contains('hidden')&&v.firstChild) window.getSelection().selectAllChildren(v);
      else return true;
      // Sofort melden, nicht erst im keyup: wer Strg VOR dem A loslässt, schickt ein keyup ohne Strg — selAllUp meldet dann erst beim nächsten keyup
      // (Release-Audit v1.9 a-1), wie Alien Pass v1.21 (run-11 e-3). Das zweite Melden im keyup verdrängt nichts (gleicher Hash im Ring).
      if(reportSel) reportSel();
      return true; }
    // Offene Rückfrage: kein Strg+N/F/S daran vorbei; alle anderen Strg-Tasten (Einfügen, Wortsprung; Strg+A siehe oben) wirken normal im Eingabefeld —
    // vorher schluckte die Weiche jede, im Kategorie-Feld ging Strg+V nicht (Querfund Alien Pass v1.20, Review N-3). Rückgängig/Wiederholen schluckt seit
    // v1.15 schon dialogKey (Ablege-Schritt ohne beforeinput, verify-v115 U).
    if(dlgResolve) return k==='n'||k==='f'||k==='s';
    if(!DEK) return false;
    if(k==='f'){ closeHelp(); tab('list'); const q=$('search'); q.focus(); q.select(); return true; }
    if(k==='n'){ closeHelp(); newEntry(); return true; }
    if(k==='s'){ if(editing) doneEditor(); return true; }   // wie „Fertig“; ohne Editor nur den Browser-Dialog schlucken
    return false;
  }

  /* ---------- Einstellungen ---------- */
  // Bewusst gesperrt: Riegel für den Fingerabdruck — nächster Start nur mit Passphrase, danach gilt er wieder (Verwerfen würde die Gewohnheit bestrafen)
  function lockNow(){ if(BIO&&(bioArmed||bioBlob())) setBioHold(true); if(PIN) pinHold=true; bioAuto=false; lockSaving(); }
  function renderSettings(){ if(!VAULT) return; const s=VAULT.settings; $('set-autolock').value=String(s.autolock); $('set-bglock').value=String(s.bgLock); $('set-clip').value=String(s.clipClear); syncCombos(); renderFontSeg();
    const on=!!VAULT.totp; $('totp-off').classList.toggle('hidden',on||!!pendingSecret); $('totp-on').classList.toggle('hidden',!on); $('totp-setup').classList.toggle('hidden',!pendingSecret);
    const bc=$('bio-card'); if(bc){ bc.classList.toggle('hidden',!BIO); const bp=bioPresent(); $('bio-off').classList.toggle('hidden',bp); $('bio-on').classList.toggle('hidden',!bp);
      // drei fertige Texte statt eines zusammengesetzten: alle tragen data-i18n, applyI18n übersetzt sie, hier wird nur umgeschaltet
      const bt=$('bio-on-text'), bk=$('bio-on-text-keep'), bv=$('bio-on-text-pending'); if(bt&&bk&&bv){ const pend=!bioArmed&&bioMarker();   // Neu-Einrichtung steht aus: kein Slot, also nicht „Aktiv“ (v1.16, Tresor-Audit run-13 R2b-4)
        const bi=$('bio-on-ic'); if(bi) bi.classList.toggle('hidden',pend); bv.classList.toggle('hidden',!pend); bt.classList.toggle('hidden',pend||bioKeep); bk.classList.toggle('hidden',pend||!bioKeep); }
      const ba=$('bio-alert'); if(ba){ ba.textContent=bioAlert()?tr('bio.alert'):''; ba.classList.toggle('hidden',!bioAlert()); } }
    // PIN-Karte nur am Desktop (Klasse .only-desk im HTML, hier zusätzlich per JS — Android später freischalten, der Code ist plattformneutral)
    const pc=$('pin-card'); if(pc){ pc.classList.toggle('hidden',!DESK); $('pin-off').classList.toggle('hidden',!!PIN); $('pin-on').classList.toggle('hidden',!PIN); }
    // FLAG_SECURE-Karte nur in der Android-App (Web/Desktop haben den Schalter nicht); Kästchen = Schutz AN
    const sc=$('secure-card'); if(sc){ sc.classList.toggle('hidden',!SEC); $('set-secure').checked=s.secure!==0; }
    const soft=document.documentElement.getAttribute('data-theme')==='soft'; $('th-dark').classList.toggle('on',!soft); $('th-soft').classList.toggle('on',soft);
    $('about-line').textContent=tr('about',{v:APP_VERSION,m:Math.round(KDF.m/1024),t:KDF.t,p:KDF.p}); }
  function setSetting(key, v){ if(!VAULT) return; const n=Number(v); if(!SETTINGS_ALLOWED[key].includes(n)) return; const before=VAULT.settings[key]; VAULT.settings[key]=n; return persist().then(()=>{ resetIdle(); return true; }).catch(e=>{ if(e&&e.locked) return false; if(VAULT){ VAULT.settings[key]=before; renderSettings(); } return false; }); }
  const setAutolock=v=>{ setSetting('autolock',v); }, setBgLock=v=>{ setSetting('bgLock',v); }, setClipClear=v=>{ setSetting('clipClear',v); };   // ohne Rückgabe (Tests warten sonst auf den Persist); setSecure nutzt das Promise
  /* ---------- FLAG_SECURE (kein Screenshot, schwarze Vorschau im App-Umschalter): ab Werk an, abschaltbar (Entscheidung 24.09.2026) ----------
     Die Wahl liegt in settings.secure (nie importiert). Gesperrt und beim Einrichten ist der Schutz IMMER an — nur eine entsperrte Sitzung
     hebt ihn auf Wunsch auf; lock() schaltet ihn wieder ein, bevor der Sperrbildschirm erscheint. Nativ setzt/löscht das Plugin die Flagge. */
  function applySecure(on){ if(!SEC) return; try{ const p=SEC.set({on:!!on}); if(p&&p.catch) p.catch(()=>{}); }catch(_){} }
  // Flagge folgt der gespeicherten Einstellung: erst nach erfolgreichem Persist umschalten, bei Fehler bleibt der Schutz an (Audit run-1 Hardening)
  function setSecure(_, elx){ if(!VAULT||!elx) return; const on=!!elx.checked; const p=setSetting('secure', on?1:0); if(p&&p.then) p.then(okk=>{ if(okk&&VAULT) applySecure(on); }); }
  function fontSize(v){ v=FONT_SIZES.includes(v)?v:'m'; try{ if(v==='m'){ document.documentElement.removeAttribute('data-font'); localStorage.removeItem(FONT_KEY); } else { document.documentElement.setAttribute('data-font',v); localStorage.setItem(FONT_KEY,v); } }catch(_){} renderFontSeg(); }
  function renderFontSeg(){ const cur=document.documentElement.getAttribute('data-font')||'m'; FONT_SIZES.forEach(k=>{ const b=$('fs-'+k); if(b) b.classList.toggle('on',k===cur); }); }
  function theme(t){ try{ if(t==='soft'){ document.documentElement.setAttribute('data-theme','soft'); localStorage.setItem('alien-theme','soft'); } else { document.documentElement.removeAttribute('data-theme'); localStorage.setItem('alien-theme','dark'); } }catch(_){} if(VAULT&&editing&&formType==='sketch') skQueue(); if(VAULT) renderSettings(); else { const soft=t==='soft'; $('th-dark').classList.toggle('on',!soft); $('th-soft').classList.toggle('on',soft); } }
  async function changePass(){
    if(changePass._busy||!VAULT) return; err('cp-err');
    if(bioEnable._busy) return err('cp-err',tr('bio.busy'));                 // nicht parallel zum Fingerabdruck-Aktivieren (Audit run-3 #5)
    if(pinEnable._busy) return err('cp-err',tr('pin.busy'));                 // ebenso wenig parallel zum PIN-Einrichten
    const cur=$('cp-cur').value, p1=$('cp1').value, p2=$('cp2').value;
    if(!cur){ maskInputs('#tab-settings'); return err('cp-err',tr('err.passEmpty')); }   // aktuelle Passphrase leer: nicht ableiten (v1.16, Pass v1.25 run-14 E-2; vorher „Aktuelle Passphrase falsch.“ nach Argon2)
    if(p1.length<12){ maskInputs('#tab-settings'); return err('cp-err',tr('err.cpShort')); }        // Tippfehler: Augen zu, die alte Passphrase bleibt nie sichtbar stehen (Audit run-8 #2)
    if(p1!==p2){ maskInputs('#tab-settings'); return err('cp-err',tr('err.cpMismatch')); }
    const btn=$('cp-btn'), orig=btn.textContent; changePass._busy=true; btn.disabled=true; btn.textContent=tr('busy.changing');
    const old={DEK,KDF,WRAP};
    try{
      try{ const kOld=await deriveKek(passBytes(cur), KDF); await unwrapDek(WRAP,kOld,KDF,false); }   // alte Passphrase real prüfen
      catch(_){ return err('cp-err',tr('err.cpWrong')); }
      if(!VAULT||!DEK) return;                                   // während Argon2 gesperrt: passCheck schickte die neue Passphrase sonst nach dem Reset in lock() durch RegExp (run-10 a-1)
      { const c=passCheck(p1); /(?:)/.exec(''); if(c.weak&&!(await ask(tr('confirm.weakPassCp',{why:whyText(c.why)}),{ok:'dlg.useAnyway'}))) return; }   // erst nach der alten Passphrase; Statics sofort leeren (v1.15, verify-v115 SA)
      if(!VAULT||!DEK) return;                                   // während der Rückfrage gesperrt
      const kdf={m:KDF.m,t:KDF.t,p:KDF.p,salt:rand(16)};
      const kNew=await deriveKek(passBytes(p1), kdf);
      const dekX=await newDek(); const wrap=await wrapDek(dekX,kNew,kdf); const dek=await unwrapDek(wrap,kNew,kdf,false);   // DEK-Rotation
      if(!VAULT||!DEK) return;                                   // zwischenzeitlich gesperrt → nichts wiederbeleben
      DEK=dek; KDF=kdf; WRAP=wrap;
      // Bei .locked NICHT zurückrollen: die alten Schlüssel wiederherzustellen würde eine gesperrte Sitzung wiederbeleben
      try{ await persist(); }catch(e){ if(!(e&&e.locked)&&VAULT){ DEK=old.DEK; KDF=old.KDF; WRAP=old.WRAP; } return; }
      const hadBio=bioArmed||!!bioBlob()||bioMarker(); if(hadBio) bioDrop(true); pinDrop(); bioGen++;   // neuer DEK/Salt: Fingerabdruck- und PIN-Slot passen nicht mehr   // neuer DEK/Salt: Fingerabdruck-Slot passt nicht mehr → bewusst neu aktivieren; bioGen++ lässt auch einen laufenden enroll verfallen (Audit run-3 #5)
      $('cp-cur').value=$('cp1').value=$('cp2').value=''; $('cp-meter').textContent=''; toast(tr(hadBio?'toast.passChangedBio':'toast.passChanged')); renderSettings();
    }finally{ changePass._busy=false; btn.disabled=false; btn.textContent=orig; /(?:)/.exec(''); }
  }
  async function wipeLocal(){ if(!VAULT||!(await ask(tr('confirm.wipe'),{ok:'dlg.deleteForever',danger:true}))) return; if(!VAULT) return;
    try{ localStorage.removeItem(LS_KEY); }catch(_){}   // auch auf Android: sonst holte migrateStore einen Rest aus dem Browser-Speicher zurück (Audit run-1b)
    // Fingerabdruck (forget: Slot, Kanarie, Merker), PIN und Warnung erst NACH dem gelungenen Löschen verwerfen (run-14 b-1): vaultDel ist asynchron und kann scheitern
    // (Android: f.delete() false) — vorher waren sie dann still weg, obwohl Notizen und Sitzung blieben. Stirbt die App dazwischen, räumt boot() ohne Datei Slot und PIN auf.
    vaultDel().then(()=>{ bioDrop(true,true); bioInval=false; pinDrop(); try{ localStorage.removeItem(BIO_ALERT_KEY); }catch(_){} editing=false; editId=null; lock(); })
      .catch(()=>toast(tr('err.wipeFailed'),{warn:true})); }

  /* ---------- misc ---------- */
  function openHelp(){ show('help-overlay'); $('help-overlay').scrollTop=0; }
  function closeHelp(){ hide('help-overlay'); }
  function toggleLang(){ setLang(LANG==='de'?'en':'de'); }
  // Stärke-Balken in der neuen Sprache (v1.15, Querfund Alien Pass v1.23 r2b-5, verify-v115 SM); renderMeter leert die Statics selbst (P14)
  function relabel(){ skRenderBar(); meterSetup(); if(!VAULT){ if(!pendingUnlock){ err('lock-err'); pinMsg(''); bioMsg(''); } return; } meterCp(); renderAddTitle(); relabelItemRows(); renderHist(); renderCounter(); if(editing&&editId){ const e=byId(editId); if(e) $('ed-meta').textContent=tr('ed.meta',{c:fmtDate(e.created),u:fmtDate(e.updated)}); } renderList(); renderTrash(); renderSettings(); renderBackupMsg(); }
  function renderAll(){ renderList(); renderSettings(); renderBackupMsg(); }
  function kdfChanged(){ kdfTouched=true; }

  return {boot,doSetup,doUnlock,doTotp,cancelTotp,lock,lockNow,tab,dialogOk,renameCat,selStart,selCancel,toggleSel,selAll,selNone,selDelete,selCat,selFav,toastAction,hideToast,dialogCancel,dialogOpen,dialogKey,
    newEntry,openEditor,doneEditor,copyCurrent,saveCurrent,dropExports,deleteCurrent,editorChanged,changeEntryType,mdModeEdit,mdModeView,mdToggle,mdCheat,mdExample,insertDate,
    addItemRow,itemEnter,itemInput,itemPaste,itemBeforeInput,itemComposition,removeItemRow,itemChanged,sortDone,resetDone,histUndo,histRedo,histKey,histBefore,histInput,histCompStart,histDragEnd,histTapGuard,optChanged,
    renderList,setCatFilter,clearCatFilter,toggleFavFilter,toggleOpenFilter,openCatMenu,toggleCatMenu,catInput,pickCat,
    openTrash,renderTrash,restoreEntry,purgeEntry,emptyTrash,
    closeMenus,syncCombo,syncCombos,toggleCombo,chooseOpt,
    suggestPass,meterSetup,meterCp,kdfChanged,
    exportVault,importVault,importSn,doImportVault,cancelImport,pickFile,
    setAutolock,setBgLock,setClipClear,setSecure,theme,fontSize,changePass,wipeLocal,
    totpStart,totpConfirm,totpCancel,totpDisable,copySecret,copyOtpauth,doBio,bioEnable,bioDisable,bioAlertOk,doPin,pinEnable,pinDisable,deskKey,
    openHelp,closeHelp,toggleLang,relabel,togglePass,maskInputs,eyeWrap,enhancePassFields,
    skMenu,skTool:skToolPick,skSize:skSizePick,skDash:skDashPick,skColor:skColorPick,skEraser,skGridStep,skClear,skPointerDown,skPointerMove,skPointerUp,skPointerCancel,skRedraw:()=>skQueue()};
})();

/* ===== KIT: Event-Delegation (die Funktion muss im App-Export stehen) ===== */
document.addEventListener('click',ev=>{
  if(!ev.target.closest('.combo')) App.closeMenus(ev);   // Klick außerhalb eines Auswahlfelds schließt jedes Menü
  const sp=ev.target.closest('[data-showpass]');
  if(sp){ App.togglePass(null,sp); return; }
  const elx=ev.target.closest('[data-action]'); if(!elx) return;
  const fn=App[elx.dataset.action]; if(typeof fn==='function') fn(elx.dataset.arg, elx, ev);   // ev: Öffnungssperre der Rückfrage (dialogOk/dialogCancel, v1.16); kein Ziel nimmt einen dritten Parameter (geprüft 18.12.2026)
});
// Auge: Fokus bleibt im Passwortfeld (Tastatur klappt nicht zu, Cursor bleibt stehen) — am Gerät bestätigt (GrapheneOS, 16.09.2026)
// Editor-Kopfzeile mit ↶/↷ (v1.10) ebenso: der Cursor bleibt im Feld, am Handy die Tastatur offen — für die ganze Zeile und auch per pointerdown, ein GESPERRTER
// Knopf bekommt kein mousedown (Release-Audit v1.10 c-3/a-3); der click auf einen freien Knopf kommt weiter an
// Nur die Haupttaste (Runde 2 a2-2): beim Mittelklick hielte der Wächter den Fokus im Feld, und Linux fügte die Mittelklick-Auswahl (auch aus fremden Programmen) dort ein
document.addEventListener('mousedown',ev=>{ if(ev.button===0&&ev.target.closest('.pw-eye,.ed-head')) ev.preventDefault(); });
document.addEventListener('pointerdown',ev=>{ if(ev.button===0&&ev.target.closest('.ed-head')) ev.preventDefault(); });
document.addEventListener('change',ev=>{
  const elx=ev.target.closest('[data-change]'); if(!elx) return;
  const a=elx.dataset.change; const fn=App[a]; if(typeof fn!=='function') return;
  if(a==='importVault'||a==='importSn') return fn(ev);
  fn(elx.value, elx);
});
document.addEventListener('input',ev=>{
  const elx=ev.target.closest('[data-input]'); if(!elx) return;
  const fn=App[elx.dataset.input]; if(typeof fn==='function') fn(elx.value, elx);
});
// Checklisten-Punkte (v1.9): Mehrzeiliges einfügen → mehrere Punkte; Zeilenumbruch ohne Enter-Taste (Android-Tastaturen) → wie Enter
document.addEventListener('paste',ev=>App.itemPaste(ev));
document.addEventListener('beforeinput',ev=>App.itemBeforeInput(ev));
// Verlauf (v1.10): NACH itemBeforeInput (sieht dessen preventDefault) bzw. NACH der input-Delegation (Teilen/Einfügen haben ihren Schritt dann schon)
document.addEventListener('beforeinput',ev=>App.histBefore(ev)); document.addEventListener('input',ev=>App.histInput(ev));
document.addEventListener('compositionstart',ev=>App.histCompStart(ev)); document.addEventListener('dragend',()=>App.histDragEnd());
['pointerdown','mousedown','click'].forEach(t=>document.addEventListener(t,ev=>App.histTapGuard(ev),true));   // Tippsperre nach Rollen der Kopfzeile (Runde 3 a3-1)
document.addEventListener('compositionstart',ev=>App.itemComposition(ev)); document.addEventListener('focusout',ev=>App.itemComposition(ev)); document.addEventListener('compositionend',ev=>App.itemComposition(ev));
document.addEventListener('keydown',ev=>{
  if(App.histKey(ev)){ ev.preventDefault(); return; }   // Strg+Z/Strg+Umschalt+Z/Strg+Y im Editor: eigener Verlauf (v1.10)
  if(App.deskKey(ev)){ ev.preventDefault(); return; }
  if(App.dialogKey(ev)){ ev.preventDefault(); return; }
  if(ev.key==='Escape'){ App.closeMenus(); App.closeHelp(); App.selCancel(); return; }
  if(ev.key!=='Enter') return;
  const elx=ev.target.closest('[data-enter]'); if(!elx) return;
  if(ev.isComposing&&elx.dataset.enter==='itemEnter') return;   // Enter beendet die Komposition (IME); ein Umbruch danach läuft über beforeinput (Release-Audit v1.9 C-4)
  const fn=App[elx.dataset.enter]; if(typeof fn==='function'){ ev.preventDefault(); fn(elx.dataset.arg, elx, ev); }   // ev wie in der Klick-Delegation: dialogOk braucht es für die Öffnungssperre (v1.16)
});
window.addEventListener('DOMContentLoaded',()=>{
  const ok=window.crypto&&crypto.subtle&&typeof WebAssembly!=='undefined'&&window.hashwasm&&typeof hashwasm.argon2id==='function';
  if(!ok){ const c=document.querySelector('.container'); c.replaceChildren(); const d=document.createElement('div'); d.className='card warn'; d.textContent=tr('nocrypto'); c.appendChild(d); return; }
  const k=document.getElementById('setup-kdf'); if(k) k.addEventListener('change',App.kdfChanged);
  // Skizze (v1.14): Zeiger auf der Fläche (Freigabe der Erfassung = Abbruch, falls noch ein Strich läuft); langes Drücken öffnet kein Kontextmenü, die Fläche
  // lässt sich nicht ziehen; Größenänderung zeichnet neu (skFit zeichnet nur bei offener Skizze in einer entsperrten Sitzung)
  const skc=document.getElementById('sk-canvas'); if(skc){ skc.addEventListener('pointerdown',App.skPointerDown); skc.addEventListener('pointermove',App.skPointerMove);
    skc.addEventListener('pointerup',App.skPointerUp); skc.addEventListener('pointercancel',App.skPointerCancel); skc.addEventListener('lostpointercapture',App.skPointerCancel);
    skc.addEventListener('contextmenu',ev=>ev.preventDefault()); skc.addEventListener('dragstart',ev=>ev.preventDefault());
    if(window.ResizeObserver) new ResizeObserver(()=>App.skRedraw()).observe(document.getElementById('sk-wrap')); }
  // Tippen auf den Hintergrund = Abbrechen — aber nur, wenn auch das Drücken dort begann: sonst brach ein im Dialog begonnenes und über dem Hintergrund
  // beendetes Ziehen (Text markieren, Knopf verfehlt) die Rückfrage ab, der click landet am gemeinsamen Vorfahren #dlg (v1.14, Kit H-4 / Alien Pass v1.22)
  // Toast über einer offenen Auswahl-Liste (v1.15, Querfund Alien Pass v1.24 / Ausgaben-Tracker v1.8; Release-Audit run-13 c-1): der Toast (z 200) lag über
  // offenen Kombi-Menüs (z 60) und fing Tipps auf Einträge unter seiner Meldung ab. Er bleibt undurchlässig — ein Tipp auf die Meldung geht NUR an einen
  // Eintrag einer offenen Liste, der genau darunter liegt. Die erste Fassung (per CSS durchlässig, solange irgendeine Liste offen ist, wie Pass v1.24) ließ
  // den Tipp auch auf „OK“ der Rückfrage „Kategorie…“ (Kategorien ohne Rückgängig entfernt) oder auf ein Kästchen der Einstellungen durch (gemessen).
  // Läuft vor der globalen Klick-Delegation (die schließt jede Liste bei einem Klick außerhalb eines Auswahlfelds); „Rückgängig“ bleibt unberührt.
  const tst=document.getElementById('toast'); if(tst) tst.addEventListener('click',ev=>{ if(ev.target.closest('#toast-btn')) return;
    tst.style.visibility='hidden'; let h=null; try{ h=document.elementFromPoint(ev.clientX,ev.clientY); }catch(_){ h=null; } tst.style.visibility='';
    const o=h&&h.closest('.combo-menu:not(.hidden) .combo-opt'); if(o) o.click(); });
  const dg=document.getElementById('dlg'); if(dg){ let dgDown=null; dg.addEventListener('pointerdown',ev=>{ dgDown=ev.target; });
    dg.addEventListener('click',ev=>{ const d=dgDown; dgDown=null; if(ev.target===dg&&d===dg) App.dialogCancel(null,null,ev); }); }   // ev: Hintergrund gesperrt wie OK (v1.16)
  if(window.AlienDesktop){   // Zweispaltig im breiten Fenster (CSS html.desk): der Editor wird rechte Spalte der Liste statt eigener Ansicht
    document.documentElement.classList.add('desk'); const a=document.getElementById('tab-add'), de=document.getElementById('detail-empty');
    if(a&&de) de.parentNode.insertBefore(a,de); }
  App.enhancePassFields();   // vor applyI18n: setzt die Augen-Beschriftung
  applyI18n();
  App.dropExports();   // Android: Klartext-Reste eines früheren „Als Datei“ aus dem App-Cache (v1.12)
  App.boot();
});
