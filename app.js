/* ================================================================
   ✨ Dahira Touba Médecine — app.js
   Toute la logique de l'application (Login, Signup, Admin, Badge)
================================================================ */

/* ------------------------------
   STORAGE KEYS
------------------------------ */
const REG_KEY = "dtm_registrants_v3";
const USER_KEY = "dtm_users_v3";
const SEQ_KEY = "dtm_seq_v3";

/* ------------------------------
   SHORT HELPERS
------------------------------ */
const $ = id => document.getElementById(id);
const load = key => JSON.parse(localStorage.getItem(key) || "[]");
const save = (key, data) => localStorage.setItem(key, JSON.stringify(data));

/* ------------------------------
   PAGE NAVIGATION
------------------------------ */
const sections = document.querySelectorAll(".pageSection");
document.querySelectorAll(".navBtn").forEach(btn => {
    btn.addEventListener("click", () => {
        sections.forEach(s => s.classList.add("hidden"));
        $(btn.dataset.target).classList.remove("hidden");
    });
});

/* ------------------------------
   MATRÍCULE GENERATION
------------------------------ */
function nextMatricule() {
    let seq = JSON.parse(localStorage.getItem(SEQ_KEY) || "{}");
    const year = new Date().getFullYear();

    seq[year] = (seq[year] || 0) + 1;
    localStorage.setItem(SEQ_KEY, JSON.stringify(seq));

    return `DTM-${year}-${String(seq[year]).padStart(4, "0")}`;
}

/* ------------------------------
   HASH PASSWORD (SHA-256)
------------------------------ */
async function hash(pwd) {
    const buffer = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(pwd)
    );
    return [...new Uint8Array(buffer)]
        .map(b => b.toString(16).padStart(2, "0"))
        .join("");
}

/* ------------------------------
   FILE TO BASE64
------------------------------ */
function fileToBase64(file) {
    return new Promise(res => {
        const reader = new FileReader();
        reader.onload = () => res(reader.result);
        reader.readAsDataURL(file);
    });
}

/* ------------------------------
   SIGNUP (INSCRIPTION COMPLETE)
------------------------------ */
$("regForm").addEventListener("submit", async (e) => {
    e.preventDefault();

    let nom = $("nom").value.trim();
    let prenom = $("prenom").value.trim();
    let tel = $("tel").value.trim();
    let email = $("email").value.trim();
    let num_piece = $("num_piece").value.trim();
    let pwd = $("password").value;
    let pwd2 = $("password2").value;

    if (pwd !== pwd2)
        return alert("Les mots de passe ne correspondent pas.");

    // Anti-doublon strict
    let registrants = load(REG_KEY);
    if (registrants.some(r =>
        r.tel === tel || r.email === email || r.num_piece === num_piece
    )) {
        return alert("Un inscrit possède déjà ce téléphone / email / numéro pièce.");
    }

    let photo = $("photo").files[0];
    let photoData = photo ? await fileToBase64(photo) : "";

    let matricule = nextMatricule();
    let id = crypto.randomUUID();
    let passHash = await hash(pwd);

    // Construire l'objet inscription
    const entry = {
        id,
        matricule,
        nom, prenom, tel, email,
        dob: $("dob").value,
        lieu_naiss: $("lieu_naiss").value,
        sexe: $("sexe").value,
        nationalite: $("nationalite").value,
        adresse: $("adresse").value,

        statut_dahira: $("statut_dahira").value,
        confrerie: $("confrerie").value,
        serigne: $("serigne").value,
        photoData,

        statut: $("statut").value,
        universite: $("universite").value,
        niveau: $("niveau").value,
        specialite: $("specialite").value,
        annee_diplome: $("annee_diplome").value,

        disponibilites: $("disponibilites").value,
        competences: $("competences").value,
        domaine: $("domaine").value,

        num_piece,
        date_emission: $("date_emission").value,
        nin: $("nin").value,

        consent: $("consent").checked,
        signature: $("signature").value.trim(),

        createdAt: new Date().toISOString()
    };

    registrants.push(entry);
    save(REG_KEY, registrants);

    // Create user account (login)
    let users = load(USER_KEY);
    users.push({
        username: email || tel,
        passwordHash: passHash,
        registrantId: id,
        role: "user"
    });
    save(USER_KEY, users);

    alert("Inscription enregistrée ! Votre matricule est : " + matricule);
    location.reload();
});

/* ------------------------------
   LOGIN USER
------------------------------ */
$("btnLogin").onclick = async () => {
    const ident = $("loginUser").value.trim();
    const pass = $("loginPass").value;

    let users = load(USER_KEY);
    let found = users.find(u => u.username === ident && u.role === "user");

    if (!found) return alert("Compte introuvable.");

    let passHash = await hash(pass);
    if (passHash !== found.passwordHash)
        return alert("Mot de passe incorrect.");

    localStorage.setItem("dtm_session", found.registrantId);

    $("btnLogin").classList.add("hidden");
    $("btnLogout").classList.remove("hidden");

    loadUserProfile();
    alert("Connexion réussie !");
};

/* ------------------------------
   LOGOUT
------------------------------ */
$("btnLogout").onclick = () => {
    localStorage.removeItem("dtm_session");
    $("btnLogout").classList.add("hidden");
    $("btnLogin").classList.remove("hidden");
    $("userProfile").innerHTML = "";
    $("badgeArea").innerHTML = "";
    alert("Déconnecté.");
};

/* ------------------------------
   LOAD USER PROFILE
------------------------------ */
function loadUserProfile() {
    let session = localStorage.getItem("dtm_session");
    if (!session) return;

    let registrants = load(REG_KEY);
    let me = registrants.find(r => r.id === session);
    if (!me) return;

    $("userProfile").innerHTML = `
        <p><strong>Nom :</strong> ${me.nom} ${me.prenom}</p>
        <p><strong>Matricule :</strong> ${me.matricule}</p>
        <p><strong>Téléphone :</strong> ${me.tel}</p>
        <p><strong>Email :</strong> ${me.email}</p>
    `;

    generateBadge(me);
}

/* ------------------------------
   GENERATE BADGE + QR
------------------------------ */
function generateBadge(user) {
    let area = $("badgeArea");
    area.innerHTML = `
        <div class="flex gap-3 items-center">
            <img src="${user.photoData || ""}" class="w-20 h-20 rounded border" />
            <div>
                <div class="font-bold">${user.nom} ${user.prenom}</div>
                <div class="text-teal-700 font-mono">${user.matricule}</div>
                <canvas id="qrCanvas"></canvas>
            </div>
        </div>
    `;

    new QRious({
        element: $("qrCanvas"),
        value: user.matricule + " - " + user.nom + " " + user.prenom,
        size: 120
    });
}

/* ------------------------------
   PRINT BADGE
------------------------------ */
$("btnPrintBadge").onclick = () => {
    window.print();
};

/* ------------------------------
   PDF BADGE
------------------------------ */
$("btnPdfBadge").onclick = async () => {
    const area = $("badgeArea");

    const canvas = await html2canvas(area);
    const imgData = canvas.toDataURL("image/png");

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF();

    pdf.addImage(imgData, "PNG", 10, 10, 180, 80);
    pdf.save("badge.pdf");
};

/* ------------------------------
   ADMIN LOGIN
------------------------------ */
$("adminLogin").onclick = () => {
    let pwd = prompt("Mot de passe admin ?");
    if (pwd !== "admin123") return alert("Mot de passe incorrect.");

    $("adminControls").classList.remove("hidden");
    alert("Admin connecté !");
};

/* ------------------------------
   ADMIN LIST
------------------------------ */
$("adminShowList").onclick = () => {
    let regs = load(REG_KEY);
    let table = $("adminTable");

    table.innerHTML = `
        <tr class="bg-gray-200">
            <th class="p-2">Matricule</th>
            <th class="p-2">Nom complet</th>
            <th class="p-2">Téléphone</th>
            <th class="p-2">Actions</th>
        </tr>
    `;

    regs.forEach(r => {
        let tr = document.createElement("tr");

        tr.innerHTML = `
            <td class="border p-2">${r.matricule}</td>
            <td class="border p-2">${r.nom} ${r.prenom}</td>
            <td class="border p-2">${r.tel}</td>
            <td class="border p-2">
                <button class="bg-red-600 text-white px-2 py-1 rounded"
                        data-id="${r.id}">
                    Supprimer
                </button>
            </td>
        `;

        tr.querySelector("button").onclick = () => {
            if (confirm("Supprimer cet inscrit ?")) {
                let list = load(REG_KEY).filter(x => x.id !== r.id);
                save(REG_KEY, list);
                $("adminShowList").click();
            }
        };

        table.appendChild(tr);
    });
};

/* ------------------------------
   EXPORT CSV
------------------------------ */
$("adminExportCSV").onclick = () => {
    let list = load(REG_KEY);
    if (!list.length) return alert("Aucune donnée.");

    let csv = "matricule,nom,prenom,tel,email\n";
    list.forEach(r => {
        csv += `${r.matricule},${r.nom},${r.prenom},${r.tel},${r.email}\n`;
    });

    let blob = new Blob([csv], { type: "text/csv" });
    let link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "inscriptions_dtm.csv";
    link.click();
};

/* ------------------------------
   ADMIN CLEAR ALL
------------------------------ */
$("adminClearAll").onclick = () => {
    if (!confirm("Supprimer toutes les inscriptions ?")) return;
    localStorage.removeItem(REG_KEY);
    localStorage.removeItem(USER_KEY);
    $("adminTable").innerHTML = "";
    alert("Base vidée.");
};

/* ------------------------------
   LOAD USER PROFILE IF CONNECTED
------------------------------ */
if (localStorage.getItem("dtm_session")) {
    $("btnLogin").classList.add("hidden");
    $("btnLogout").classList.remove("hidden");
    loadUserProfile();
}
