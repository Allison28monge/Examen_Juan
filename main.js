let allRepos = [];
let languageData = {};

const usernameInput = document.getElementById('username');
const searchBtn = document.getElementById('searchBtn');
const loading = document.getElementById('loading');
const error = document.getElementById('error');
const results = document.getElementById('results');
const languageSelect = document.getElementById('languageSelect');

searchBtn.addEventListener('click', searchUser);
usernameInput.addEventListener('keypress', function (e) {
    if (e.key === 'Enter') {
        searchUser();
    };
});

async function searchUser() {
    const username = usernameInput.value.trim();
        if (!username) {
        showError('Por favor ingresa un nombre de usuario');
        return;
    }
    
    showLoading();
    hideError();
    hideResults();
    
    try {
        // Obtener datos del usuario
        const userData = await fetchGitHubAPI(`https://api.github.com/users/${username}`);
        
        // Obtener repositorios del usuario
        const repos = await fetchGitHubAPI(`https://api.github.com/users/${username}/repos?per_page=100&sort=updated`);
        allRepos = repos;
        
        // Procesar lenguajes de programación
        await processLanguages(username, repos);
        
        // Obtener actividad reciente (commits)
        await getRecentActivity(username, repos.slice(0, 10));
        
        // Mostrar resultados
        displayUserData(userData);
        displayLanguageStats();
        displayRepos(repos);
        
        hideLoading();
        showResults();
        
    } catch (err) {
        hideLoading();
        showError(err.message || 'Error al obtener datos del usuario. Verifica que el nombre de usuario sea correcto.');
    }
}

async function fetchGitHubAPI(url) {
    const response = await fetch(url);
    
    if (!response.ok) {
        if (response.status === 404) {
            throw new Error('Usuario no encontrado');
        } else if (response.status === 403) {
            throw new Error('Límite de API excedido. Intenta más tarde.');
        }
        throw new Error('Error al conectar con GitHub');
    }
    
    return await response.json();
}

async function processLanguages(username, repos) {
 languageData = {};
    
    // Obtener lenguajes de cada repositorio
    for (const repo of repos) {
        if (repo.fork) continue; // Ignorar forks
        
        try {
            const languages = await fetchGitHubAPI(`https://api.github.com/repos/${username}/${repo.name}/languages`);
            
            for (const [lang, bytes] of Object.entries(languages)) {
                if (!languageData[lang]) {
                    languageData[lang] = {
                        bytes: 0,
                        repos: []
                    };
                }
                languageData[lang].bytes += bytes;
                if (!languageData[lang].repos.includes(repo.name)) {
                    languageData[lang].repos.push(repo.name);
                }
            }
        } catch (err) {
            console.error(`Error al obtener lenguajes de ${repo.name}:`, err);
        }
    }
    
    // Actualizar select de lenguajes
    updateLanguageSelect();
}

function updateLanguageSelect() {
        languageSelect.innerHTML = '<option value="all">Todos los lenguajes</option>';
    
    const languages = Object.keys(languageData).sort();
    languages.forEach(lang => {
        const option = document.createElement('option');
        option.value = lang;
        option.textContent = `${lang} (${languageData[lang].repos.length} repos)`;
        languageSelect.appendChild(option);
    });
}

async function getRecentActivity(username, repos) {const activityList = document.getElementById('activityList');
    activityList.innerHTML = '<p>Cargando commits...</p>';
    
    const allCommits = [];
    
    for (const repo of repos) {
        try {
            const commits = await fetchGitHubAPI(`https://api.github.com/repos/${username}/${repo.name}/commits?per_page=5`);
            
            commits.forEach(commit => {
                allCommits.push({
                    repo: repo.name,
                    repoLanguage: repo.language,
                    message: commit.commit.message,
                    author: commit.commit.author.name,
                    date: new Date(commit.commit.author.date),
                    sha: commit.sha.substring(0, 7)
                });
            });
        } catch (err) {
            console.error(`Error al obtener commits de ${repo.name}:`, err);
        }
    }
    
    // Ordenar por fecha
    allCommits.sort((a, b) => b.date - a.date);
    
    // Mostrar últimos 20 commits
    displayActivity(allCommits.slice(0, 20));
}

function displayUserData(user) {
     document.getElementById('userAvatar').src = user.avatar_url;
    document.getElementById('userName').textContent = user.name || user.login;
    document.getElementById('userBio').textContent = user.bio || 'Sin biografía';
    document.getElementById('userRepos').textContent = user.public_repos;
    document.getElementById('userFollowers').textContent = user.followers;
    document.getElementById('userFollowing').textContent = user.following;
}

function displayLanguageStats() {
    const statsContainer = document.getElementById('languageStats');
    statsContainer.innerHTML = '';
    
    // Calcular total de bytes
    const totalBytes = Object.values(languageData).reduce((sum, data) => sum + data.bytes, 0);
    
    // Ordenar lenguajes por bytes
    const sortedLanguages = Object.entries(languageData)
        .sort((a, b) => b[1].bytes - a[1].bytes);
    
    sortedLanguages.forEach(([lang, data]) => {
        const percentage = ((data.bytes / totalBytes) * 100).toFixed(1);
        
        const langItem = document.createElement('div');
        langItem.className = 'language-item';
        langItem.innerHTML = `
            <h4>${lang}</h4>
            <p>${data.repos.length} repositorio(s)</p>
            <p>${formatBytes(data.bytes)}</p>
            <div class="language-bar">
                <div class="language-bar-fill" style="width: ${percentage}%"></div>
            </div>
            <p style="margin-top: 5px; font-size: 0.85em; color: #888;">${percentage}% del total</p>
        `;
        statsContainer.appendChild(langItem);
    });
}

function displayRepos(repos) {
     const reposList = document.getElementById('reposList');
    reposList.innerHTML = '';
    
    repos.forEach(repo => {
        const repoItem = document.createElement('div');
        repoItem.className = 'repo-item';
        repoItem.innerHTML = `
            <h4>${repo.name}</h4>
            <p>${repo.description || 'Sin descripción'}</p>
            <div class="repo-meta">
                ${repo.language ? `<span>${repo.language}</span>` : ''}
                <span>${repo.stargazers_count} estrellas</span>
                <span>${repo.forks_count} forks</span>
                <span>${new Date(repo.updated_at).toLocaleDateString()}</span>
            </div>
        `;
        reposList.appendChild(repoItem);
    });
}

function displayActivity(commits) {
    const activityList = document.getElementById('activityList');
    activityList.innerHTML = '';
    
    if (commits.length === 0) {
        activityList.innerHTML = '<p>No se encontraron commits recientes</p>';
        return;
    }
    
    commits.forEach(commit => {
        const commitItem = document.createElement('div');
        commitItem.className = 'commit-item';
        commitItem.innerHTML = `
            <strong>${commit.repo}</strong>
            <p>${commit.message}</p>
            <div class="commit-meta">
                ${commit.repoLanguage ? `${commit.repoLanguage} • ` : ''}
                ${commit.author} • 
                ${commit.date.toLocaleDateString()} ${commit.date.toLocaleTimeString()} • 
                #${commit.sha}
            </div>
        `;
        activityList.appendChild(commitItem);
    });
}


function formatByLanguage() {
     const selectedLang = languageSelect.value;
    
    if (selectedLang === 'all') {
        displayRepos(allRepos);
    } else {
        const filteredRepos = allRepos.filter(repo => repo.language === selectedLang);
        displayRepos(filteredRepos);
    }
}

//funciones auxiliares de interfaz

function formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

function showLoading() {
    loading.classList.remove('hidden');
}

function hideLoading() {
    loading.classList.add('hidden');
}

function showError(message) {
    error.textContent = message;
    error.classList.remove('hidden');
}

function hideError() {
    error.classList.add('hidden');
}

function showResults() {
    results.classList.remove('hidden');
}

function hideResults() {
    results.classList.add('hidden');
}
