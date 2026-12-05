# L'image du site de Cause (cause.fr), construite par
# `.github/workflows/deployer-site.yml` :
#
#   node scripts/assembler-site.mjs <dossier>
#   docker build -f docker/site/Dockerfile --build-context site=<dossier> docker/site
#
# Les pages arrivent par un contexte à part : la configuration de nginx ne se
# retrouve donc pas parmi les fichiers servis.
FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY --from=site --chown=nginx:nginx . /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
