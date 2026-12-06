/* Frontend configuration.
   Leave API_BASE_URL empty when index.html is served by the Spring Boot app itself
   (local run or Railway) - requests then go to the same origin and CORS is not involved.
   Only set it if the frontend is hosted somewhere else, e.g.
   API_BASE_URL: 'https://your-app.up.railway.app' */
window.APP_CONFIG = { API_BASE_URL: '' };
