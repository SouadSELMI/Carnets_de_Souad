(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const toast = $("#toast");
  let supabaseClient = null;
  let currentUser = null;
  let currentProfile = null;
  let recipes = [];

  function notify(message) {
    toast.textContent = message;
    toast.classList.add("visible");
    window.setTimeout(() => toast.classList.remove("visible"), 4200);
  }

  function escapeHtml(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  function configured() {
    return window.SUPABASE_URL &&
      !window.SUPABASE_URL.includes("TON-PROJET") &&
      window.SUPABASE_ANON_KEY &&
      !window.SUPABASE_ANON_KEY.includes("TA_CLE");
  }

  function updateAuthUI() {
    $("#logout-button").hidden = !currentUser;
    $("#member-status").textContent = currentUser
      ? `Connecté : ${currentUser.email}${currentProfile?.is_admin ? " — administrateur" : ""}.`
      : "Vous consultez le site en visiteur. Connectez-vous pour télécharger les PDF.";
    $("#administration").hidden = !currentProfile?.is_admin;
  }

  async function loadProfile() {
    currentProfile = null;
    if (currentUser) {
      const { data, error } = await supabaseClient
        .from("profiles").select("display_name,is_admin")
        .eq("id", currentUser.id).maybeSingle();
      if (error) console.error("Profil non chargé :", error.message);
      currentProfile = data;
    }
    updateAuthUI();
  }

  async function loadRecipes() {
    $("#catalogue-message").textContent = "Chargement des recettes…";
    const { data, error } = await supabaseClient
      .from("recipes")
      .select("id,title,country,category,description,preparation_time,image_url,ingredients,steps,created_at")
      .eq("is_published", true)
      .order("created_at", { ascending: false });

    if (error) {
      $("#catalogue-message").textContent = "Impossible de charger les recettes. Vérifiez la configuration Supabase.";
      console.error(error);
      return;
    }
    recipes = data || [];
    renderRecipes();
  }

  function renderRecipes() {
    const country = $("#country-filter").value;
    const category = $("#category-filter").value;
    const query = $("#search-input").value.trim().toLocaleLowerCase("fr");
    const filtered = recipes.filter(recipe =>
      (!country || recipe.country === country) &&
      (!category || recipe.category === category) &&
      (!query || recipe.title.toLocaleLowerCase("fr").includes(query))
    );

    $("#recipe-grid").innerHTML = filtered.map(recipe => `
      <article class="recipe-card">
        ${recipe.image_url ? `<img src="${escapeHtml(recipe.image_url)}" alt="${escapeHtml(recipe.title)}" loading="lazy">` : `<div class="recipe-placeholder" aria-hidden="true"></div>`}
        <div class="recipe-card-body">
          <div class="recipe-meta"><span>${escapeHtml(recipe.country)}</span><span>·</span><span>${escapeHtml(recipe.category)}</span></div>
          <h3>${escapeHtml(recipe.title)}</h3>
          <p>${escapeHtml(recipe.description)}</p>
          <button class="button button-dark" type="button" data-recipe-id="${escapeHtml(recipe.id)}">Consulter la recette</button>
        </div>
      </article>`).join("");

    $("#catalogue-message").textContent = filtered.length
      ? `${filtered.length} recette(s) affichée(s).`
      : "Aucune recette ne correspond à ces filtres.";
  }

  function showRecipe(recipeId) {
    const recipe = recipes.find(item => item.id === recipeId);
    if (!recipe) return;

    $("#recipe-detail-content").innerHTML = `
      <div class="dialog-content">
        <p class="eyebrow">${escapeHtml(recipe.country)} · ${escapeHtml(recipe.category)}</p>
        <h2>${escapeHtml(recipe.title)}</h2>
        <p>${escapeHtml(recipe.description)}</p>
        <p><strong>Temps :</strong> ${escapeHtml(recipe.preparation_time || "Non précisé")}</p>
        <h3>Ingrédients</h3>
        <ul>${(recipe.ingredients || []).map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
        <h3>Préparation</h3>
        <ol>${(recipe.steps || []).map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ol>
        <div class="dialog-actions">
          ${currentUser ? `<button class="button button-primary" type="button" id="download-pdf" data-testid="download-pdf">Télécharger la fiche PDF</button>` : `<a class="button button-primary" href="#compte" id="login-to-download">Se connecter pour télécharger</a>`}
        </div>
      </div>`;

    $("#recipe-dialog").showModal();

    const downloadButton = $("#download-pdf");
    if (downloadButton) {
      downloadButton.addEventListener("click", () => downloadPdf(recipe.id));
    }
    const loginLink = $("#login-to-download");
    if (loginLink) loginLink.addEventListener("click", () => $("#recipe-dialog").close());
  }

  async function downloadPdf(recipeId) {
    if (!currentUser) {
      notify("Connectez-vous pour télécharger cette recette.");
      return;
    }
    const button = $("#download-pdf");
    button.disabled = true;
    button.textContent = "Préparation du PDF…";
    try {
      const { data, error } = await supabaseClient.functions.invoke("recipe-pdf", {
        body: { recipe_id: recipeId }
      });
      if (error) throw error;
      if (!data?.pdf_base64) throw new Error("Le service PDF n'a pas renvoyé de fichier.");
      const binary = atob(data.pdf_base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${recipeId}-recette-souad.pdf`;
      link.click();
      URL.revokeObjectURL(url);
      notify("Votre fiche recette est prête.");
    } catch (error) {
      console.error(error);
      notify("Téléchargement impossible : " + (error.message || "erreur inconnue"));
    } finally {
      button.disabled = false;
      button.textContent = "Télécharger la fiche PDF";
    }
  }

  async function handleSignup(event) {
    event.preventDefault();
    const name = $("#signup-name").value.trim();
    const email = $("#signup-email").value.trim();
    const password = $("#signup-password").value;
    const { error } = await supabaseClient.auth.signUp({
      email, password,
      options: {
        data: { display_name: name },
        emailRedirectTo: window.location.origin + window.location.pathname
      }
    });
    if (error) return notify(error.message);
    event.target.reset();
    notify("Inscription enregistrée. Consultez votre boîte e-mail pour confirmer votre adresse.");
  }

  async function handleLogin(event) {
    event.preventDefault();
    const email = $("#login-email").value.trim();
    const password = $("#login-password").value;
    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) return notify(error.message);
    event.target.reset();
    notify("Connexion réussie.");
  }

  async function handleLogout() {
    const { error } = await supabaseClient.auth.signOut();
    if (error) return notify(error.message);
    notify("Vous êtes déconnecté.");
  }

  async function resetPassword() {
    const email = $("#login-email").value.trim();
    if (!email) return notify("Saisissez votre adresse e-mail dans le champ de connexion.");
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname
    });
    notify(error ? error.message : "Si le compte existe, un e-mail de réinitialisation sera envoyé.");
  }

  async function publishRecipe(event) {
    event.preventDefault();
    if (!currentProfile?.is_admin) return notify("Accès administrateur requis.");
    const lines = selector => $(selector).value.split("\n").map(line => line.trim()).filter(Boolean);
    const payload = {
      title: $("#recipe-title").value.trim(),
      country: $("#recipe-country").value,
      category: $("#recipe-category").value,
      preparation_time: $("#recipe-duration").value.trim() || null,
      image_url: $("#recipe-image").value.trim() || null,
      description: $("#recipe-description").value.trim(),
      ingredients: lines("#recipe-ingredients"),
      steps: lines("#recipe-steps"),
      is_published: true,
      created_by: currentUser.id
    };
    const { error } = await supabaseClient.from("recipes").insert(payload);
    if (error) return notify("Publication impossible : " + error.message);
    event.target.reset();
    notify("La recette a été publiée.");
    await loadRecipes();
  }

  async function init() {
    if (!configured() || !window.supabase) {
      $("#catalogue-message").textContent = "Configuration requise : renseignez l'URL et la clé publishable de Supabase dans js/config.js, puis exécutez le script SQL fourni.";
      $("#signup-form").addEventListener("submit", event => { event.preventDefault(); notify("Configurez d'abord Supabase dans js/config.js."); });
      $("#login-form").addEventListener("submit", event => { event.preventDefault(); notify("Configurez d'abord Supabase dans js/config.js."); });
      return;
    }

    supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
    $("#signup-form").addEventListener("submit", handleSignup);
    $("#login-form").addEventListener("submit", handleLogin);
    $("#logout-button").addEventListener("click", handleLogout);
    $("#reset-password").addEventListener("click", resetPassword);
    $("#recipe-form").addEventListener("submit", publishRecipe);
    $("#recipe-grid").addEventListener("click", event => {
      const button = event.target.closest("[data-recipe-id]");
      if (button) showRecipe(button.dataset.recipeId);
    });
    $("#country-filter").addEventListener("change", renderRecipes);
    $("#category-filter").addEventListener("change", renderRecipes);
    $("#search-input").addEventListener("input", renderRecipes);
    $("#close-dialog").addEventListener("click", () => $("#recipe-dialog").close());
    $("#recipe-dialog").addEventListener("click", event => {
      if (event.target === $("#recipe-dialog")) $("#recipe-dialog").close();
    });

    const { data: { user } } = await supabaseClient.auth.getUser();
    currentUser = user;
    await loadProfile();
    await loadRecipes();

    supabaseClient.auth.onAuthStateChange(async (_event, session) => {
      currentUser = session?.user || null;
      await loadProfile();
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
