import './style.css'
import { initializeApp } from 'firebase/app'
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
  getFirestore,
} from 'firebase/firestore'

// Web app configuration is intended to be used in the browser. Firestore
// Security Rules below enforce access; never put an Admin SDK key here.
const firebaseApp = initializeApp({
  apiKey: 'AIzaSyCFHDfDsFcJLzWWHmwtuXayM_igTsd44a0',
  authDomain: 'hundeklubben-4799f.firebaseapp.com',
  projectId: 'hundeklubben-4799f',
  storageBucket: 'hundeklubben-4799f.firebasestorage.app',
  messagingSenderId: '382756978436',
  appId: '1:382756978436:web:8ab76619568a65f9f6da51',
})
const auth = getAuth(firebaseApp)
const db = getFirestore(firebaseApp)

type Dog = { id: string; name: string; age: number; breed: string }
const app = document.querySelector<HTMLDivElement>('#app')!
let currentUser: User | null = null
let dogs: Dog[] = []
let stopDogs: Unsubscribe | null = null
let screen: 'home' | 'login' | 'register' | 'dashboard' = 'home'
let busy = false

const escapeHtml = (value: unknown = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)
const userName = (user: User) => user.displayName?.trim() || user.email?.split('@')[0] || 'venn'
const dogCollection = (uid: string) => collection(db, 'users', uid, 'dogs')

function header() {
  return `<header class="site-header"><a class="brand" href="#" data-home aria-label="Hundeklubben hjem"><span>hundeklubben<span class="green">.</span></span></a><nav class="main-nav"><a href="#about">Om oss</a><a href="#benefits">For medlemmer</a></nav><div class="header-actions">${currentUser ? `<button class="hello" type="button" data-dashboard aria-label="Gå til kontoen din">Hei, ${escapeHtml(userName(currentUser))}</button><button class="btn btn-outline btn-small" data-logout>Logg ut</button>` : `<button class="btn btn-outline btn-small" data-login>Logg inn</button><button class="btn btn-dark btn-small" data-register>Bli medlem</button>`}</div></header>`
}

function footer() {
  return `<footer class="site-footer"><a class="brand" href="#" data-home><span>hundeklubben<span class="green">.</span></span></a><span>Gode turer starter med gode venner.</span><span>Laget med 🐾 i Norge · 2026</span></footer>`
}

function frame(content: string) {
  app.innerHTML = `${header()}${content}${footer()}`
  app.querySelectorAll('[data-home]').forEach((element) => element.addEventListener('click', (event) => { event.preventDefault(); screen = currentUser ? 'dashboard' : 'home'; render() }))
  app.querySelectorAll<HTMLAnchorElement>('.main-nav a[href^="#"]').forEach((link) => link.addEventListener('click', (event) => {
    if (screen === 'home') return
    event.preventDefault()
    const targetId = link.hash.slice(1)
    screen = 'home'
    render()
    history.replaceState(null, '', `#${targetId}`)
    requestAnimationFrame(() => document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }))
  app.querySelector('[data-login]')?.addEventListener('click', () => { screen = 'login'; render() })
  app.querySelector('[data-register]')?.addEventListener('click', () => { screen = 'register'; render() })
  app.querySelector('[data-dashboard]')?.addEventListener('click', () => { screen = 'dashboard'; history.replaceState(null, '', `${location.pathname}${location.search}`); render() })
  app.querySelector('[data-logout]')?.addEventListener('click', async () => { await signOut(auth) })
}

function landing() {
  frame(`<main><section class="hero"><div class="hero-copy"><div class="eyebrow">ET FELLESSKAP FOR DEG OG HUNDEN</div><h1>Gode dager.<br>Flere turer.<br><em>Sammen.</em></h1><p class="lede">Et lite fellesskap for deg og hunden din. Samle hundenes informasjon og finn inspirasjon til nye turer.</p><div class="hero-actions"><button class="btn btn-dark" data-register>Bli medlem</button><a class="text-link" href="#about">Les om klubben</a></div><div class="member-proof"><div class="avatar-stack"><span>🐕</span><span>🐩</span><span>🦮</span></div><span><strong>Hundeglede for alle</strong><br>Store og små hunder er velkommen.</span></div></div><div class="hero-art"><div class="sun"></div><div class="photo-frame"><img src="https://images.unsplash.com/photo-1551717743-49959800b1f6?auto=format&fit=crop&w=1300&q=85" alt="En hund nyter en tur i naturen"><div class="photo-label"><span>✳</span><span>SAMMEN UTE<br><strong>hver tur teller</strong></span></div></div><div class="floating-note">✳ Mer tid ute<br>flere gode turer</div><div class="art-caption">GODE TURER SAMMEN</div></div></section><section class="benefits" id="benefits"><article><span aria-hidden="true">01</span><div><strong>Et trygt fellesskap</strong><small>Møt andre hundeeiere og del gode turer.</small></div></article><article><span aria-hidden="true">02</span><div><strong>Alt om hundene dine</strong><small>Navn, alder og rase samlet på ett sted.</small></div></article><article><span aria-hidden="true">03</span><div><strong>Mer tid til tur</strong><small>En ryddig oversikt gjør hverdagen enklere.</small></div></article></section><section class="about" id="about"><div class="eyebrow">ET GODT STED Å STARTE</div><h2>Et fellesskap for<br><em>deg og hunden din.</em></h2><p>Hundeklubben gjør det enkelt å samle informasjon om hundene dine. Opprett en konto, legg til hundene dine og finn inspirasjon til flere gode turer.</p><button class="btn btn-dark" data-register>Finn din plass</button></section></main>`)
  app.querySelectorAll('[data-register]').forEach((button) => button.addEventListener('click', () => { screen = 'register'; render() }))
}

function authPage(mode: 'login' | 'register', message = '') {
  const registering = mode === 'register'
  frame(`<main class="auth-layout"><aside class="auth-art"><div class="eyebrow">HYGGELIG Å SE DEG</div><h2>Hundeliv er<br><em>best sammen.</em></h2><p>Samle hundene dine på ett sted, og ha oversikt når du trenger den.</p><div class="auth-dog">🐕</div><small>GODE TURER SAMMEN</small></aside><section class="auth-panel"><button class="back-home" data-home>← Til forsiden</button><div class="auth-form-wrap"><div class="eyebrow">${registering ? 'BLI EN DEL AV KLUBBEN' : 'HYGGELIG Å SE DEG IGJEN'}</div><h1>${registering ? 'Opprett konto' : 'Velkommen tilbake'}</h1><p>${registering ? 'Lag en konto for å samle informasjonen om hundene dine.' : 'Logg inn for å se profilen og hundene dine.'}</p><div class="auth-tabs"><button class="${!registering ? 'active' : ''}" data-mode="login">Logg inn</button><button class="${registering ? 'active' : ''}" data-mode="register">Opprett konto</button></div>${message ? `<div class="notice error" role="alert">${escapeHtml(message)}</div>` : ''}<form id="auth-form">${registering ? `<label for="displayName">Navnet ditt</label><input id="displayName" name="displayName" autocomplete="name" placeholder="F.eks. Nora Hansen" maxlength="60" required>` : ''}<label for="email">E-postadresse</label><input id="email" name="email" type="email" autocomplete="email" placeholder="navn@eksempel.no" maxlength="254" required><label for="password">Passord</label><input id="password" name="password" type="password" autocomplete="${registering ? 'new-password' : 'current-password'}" minlength="6" placeholder="${registering ? 'Minst 6 tegn' : 'Passordet ditt'}" required><button class="btn btn-dark submit" type="submit">${registering ? 'Opprett konto' : 'Logg inn'}</button></form><p class="privacy">Profilen og hundene dine er bare synlige for deg.</p></div></section></main>`)
  app.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((button) => button.addEventListener('click', () => { screen = button.dataset.mode as 'login' | 'register'; render() }))
  app.querySelector<HTMLFormElement>('#auth-form')?.addEventListener('submit', async (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget as HTMLFormElement)
    const button = app.querySelector<HTMLButtonElement>('.submit')!
    busy = true; button.disabled = true; button.textContent = 'Et øyeblikk …'
    try {
      const email = String(form.get('email')).trim().toLowerCase()
      const password = String(form.get('password'))
      if (registering) {
        const displayName = String(form.get('displayName')).trim()
        if (!displayName) {
          busy = false
          authPage(mode, 'Skriv inn navnet ditt.')
          return
        }
        const credential = await createUserWithEmailAndPassword(auth, email, password)
        await updateProfile(credential.user, { displayName })
        await setDoc(doc(db, 'users', credential.user.uid), { displayName, email: credential.user.email, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
      } else {
        await signInWithEmailAndPassword(auth, email, password)
      }
      busy = false
      currentUser = auth.currentUser
      screen = 'dashboard'
      render()
    } catch (error) {
      busy = false
      if (auth.currentUser) await signOut(auth)
      authPage(mode, friendlyError(error))
    }
  })
}

function friendlyError(error: unknown) {
  const code = (error as { code?: string })?.code || ''
  const messages: Record<string, string> = {
    'auth/email-already-in-use': 'Denne e-postadressen har allerede en konto. Prøv å logge inn.',
    'auth/invalid-email': 'Sjekk at e-postadressen er skrevet riktig.',
    'auth/invalid-credential': 'E-postadressen eller passordet stemmer ikke.',
    'auth/weak-password': 'Passordet må være minst 6 tegn.',
    'auth/too-many-requests': 'For mange forsøk. Prøv igjen litt senere.',
    'auth/network-request-failed': 'Kunne ikke koble til. Sjekk internettforbindelsen din.',
    'permission-denied': 'Tilgang avvist. Kontroller at Firestore-reglene er publisert.',
    unavailable: 'Tjenesten er utilgjengelig akkurat nå. Prøv igjen senere.',
  }
  return messages[code] || 'Noe gikk galt. Kontroller Firebase-oppsettet og prøv igjen.'
}

function dashboard() {
  if (!currentUser) return
  const firstName = userName(currentUser).split(/\s+/)[0]
  frame(`<main class="dashboard"><div class="dash-heading"><div><div class="eyebrow">DITT LILLE HJØRNE</div><h1>Hei, ${escapeHtml(firstName)}<span class="green">.</span></h1><p>Her finner du hundene dine og kan legge til flere.</p></div><button class="btn btn-dark" data-add>＋ Registrer hund</button></div><section class="profile-strip"><div class="profile-avatar">${escapeHtml(userName(currentUser).split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase())}</div><div><small>MEDLEM</small><strong>${escapeHtml(userName(currentUser))}</strong><span>${escapeHtml(currentUser.email || '')}</span></div><div class="profile-note">Klar for en ny tur?</div></section><section class="dogs-section"><div class="section-heading"><div><small>FLOKKEN DIN</small><h2>Mine hunder <span class="count" id="dog-count">${dogs.length}</span></h2></div><button class="add-link" data-add>+ Legg til hund</button></div><div class="dog-grid" id="dog-list"><div class="loading-card"><span class="spinner"></span> Henter flokken din …</div></div></section><aside class="dash-note"><span>☼</span><p><strong>En liten påminnelse</strong><br>Vannflaske, pose og en god dose nysgjerrighet. Klar for neste tur?</p><span>🐾</span></aside></main>`)
  app.querySelectorAll('[data-add]').forEach((button) => button.addEventListener('click', () => dogDialog()))
  stopDogs?.()
  stopDogs = onSnapshot(dogCollection(currentUser.uid), (snapshot) => {
    dogs = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Dog).sort((a, b) => a.name.localeCompare(b.name, 'no'))
    renderDogs()
  }, (error) => showDogError(error))
}

function renderDogs() {
  const list = app.querySelector<HTMLDivElement>('#dog-list')
  const count = app.querySelector<HTMLSpanElement>('#dog-count')
  if (!list || !count) return
  count.textContent = String(dogs.length)
  if (!dogs.length) {
    list.innerHTML = `<article class="empty-card"><div class="empty-paw">🐾</div><small>KOM I GANG</small><h3>Start flokken din</h3><p>Legg til den første hunden din for å samle navn, alder og rase her.</p><button class="btn btn-dark" data-empty-add>＋ Registrer den første hunden</button></article>`
    list.querySelector('[data-empty-add]')?.addEventListener('click', () => dogDialog())
    return
  }
  list.innerHTML = dogs.map((dog, index) => `<article class="dog-card"><div class="dog-card-art tone-${index % 3}"><span class="sparkle">✳</span><span class="dog-emoji">${['🐕', '🐩', '🦮'][index % 3]}</span><span class="dog-number">#${String(index + 1).padStart(2, '0')}</span></div><div class="dog-card-body"><small>${escapeHtml(dog.breed)}</small><h3>${escapeHtml(dog.name)}</h3><div class="dog-meta">◷ ${escapeHtml(dog.age)} ${dog.age === 1 ? 'år' : 'år'} <span>♡ Din beste venn</span></div><div class="dog-actions"><button data-edit="${escapeHtml(dog.id)}">Rediger</button><button class="delete-action" data-delete="${escapeHtml(dog.id)}">Slett</button></div></div></article>`).join('') + `<button class="add-card" data-add><span>＋</span><strong>Legg til en hund</strong><small>Det er alltid plass til én til.</small></button>`
  list.querySelectorAll<HTMLButtonElement>('[data-edit]').forEach((button) => button.addEventListener('click', () => dogDialog(dogs.find((dog) => dog.id === button.dataset.edit))))
  list.querySelectorAll<HTMLButtonElement>('[data-delete]').forEach((button) => button.addEventListener('click', () => removeDog(button.dataset.delete!)))
  list.querySelector('[data-add]')?.addEventListener('click', () => dogDialog())
}

function showDogError(error: unknown) {
  const list = app.querySelector<HTMLDivElement>('#dog-list')
  if (list) list.innerHTML = `<div class="notice error">${escapeHtml(friendlyError(error))}<br><small>Sjekk at Firestore er opprettet og reglene er publisert.</small></div>`
}

function dogDialog(dog?: Dog) {
  const dialog = document.createElement('dialog')
  dialog.className = 'dog-dialog'
  dialog.innerHTML = `<form method="dialog" class="dialog-top"><button class="close" aria-label="Lukk">×</button></form><div class="eyebrow">${dog ? 'LITT NYTT OM TURVENNEN' : 'BLI BEDRE KJENT'}</div><h2>${dog ? 'Rediger hund' : 'Registrer en hund'}</h2><p>Legg til navn, alder og rase på hunden din.</p><form id="dog-form"><label for="dog-name">Navn</label><input id="dog-name" name="name" maxlength="50" placeholder="F.eks. Luna" value="${escapeHtml(dog?.name || '')}" required><label for="dog-age">Alder (år)</label><input id="dog-age" name="age" type="number" min="0" max="40" step="0.5" placeholder="F.eks. 3" value="${escapeHtml(dog?.age ?? '')}" required><label for="dog-breed">Rase</label><input id="dog-breed" name="breed" maxlength="60" placeholder="F.eks. Golden retriever" value="${escapeHtml(dog?.breed || '')}" required><div class="dialog-actions"><button type="button" class="btn btn-outline" data-cancel>Avbryt</button><button type="submit" class="btn btn-dark">${dog ? 'Lagre endringer' : 'Lagre hund'}</button></div></form>`
  document.body.append(dialog)
  dialog.showModal()
  const close = () => { dialog.close(); dialog.remove() }
  dialog.querySelector('.dialog-top')?.addEventListener('submit', (event) => { event.preventDefault(); close() })
  dialog.querySelector('[data-cancel]')?.addEventListener('click', close)
  dialog.addEventListener('click', (event) => { if (event.target === dialog) close() })
  dialog.querySelector<HTMLFormElement>('#dog-form')?.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (!currentUser) return
    const data = new FormData(event.currentTarget as HTMLFormElement)
    const payload = { name: String(data.get('name')).trim(), age: Number(data.get('age')), breed: String(data.get('breed')).trim(), updatedAt: serverTimestamp() }
    if (!payload.name || !payload.breed || payload.age < 0 || payload.age > 40 || !Number.isFinite(payload.age)) return
    const button = dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!
    button.disabled = true
    try {
      if (dog) await updateDoc(doc(db, 'users', currentUser.uid, 'dogs', dog.id), payload)
      else await addDoc(dogCollection(currentUser.uid), { ...payload, createdAt: serverTimestamp() })
      close()
    } catch (error) {
      const notice = document.createElement('div')
      notice.className = 'notice error'
      notice.textContent = friendlyError(error)
      dialog.querySelector('#dog-form')?.prepend(notice)
      button.disabled = false
    }
  })
  dialog.querySelector<HTMLInputElement>('#dog-name')?.focus()
}

async function removeDog(id: string) {
  const dog = dogs.find((item) => item.id === id)
  if (!dog || !currentUser || !window.confirm(`Vil du slette ${dog.name}?`)) return
  try { await deleteDoc(doc(db, 'users', currentUser.uid, 'dogs', id)) }
  catch (error) { window.alert(friendlyError(error)) }
}

function render() {
  if (screen === 'home') landing()
  else if (screen === 'login' || screen === 'register') authPage(screen)
  else dashboard()
}

onAuthStateChanged(auth, (user) => {
  currentUser = user
  if (busy) return
  if (user) screen = 'dashboard'
  else {
    stopDogs?.(); stopDogs = null; dogs = []
    if (screen === 'dashboard') screen = 'home'
  }
  render()
})
