sudo docker run -d \
  --name asg-backend \
  --restart unless-stopped \
  --network web \
  --env-file .asg-env \
  --label "traefik.enable=true" \
  --label "traefik.http.routers.backend_asg.rule=Host(\`backend.alliancesolution.store\`) || Host(\`www.backend.alliancesolution.store\`)" \
  --label "traefik.http.routers.backend_asg.entrypoints=https" \
  --label "traefik.http.routers.backend_asg.tls=true" \
  --label "traefik.http.routers.backend_asg.tls.certresolver=letsencrypt" \
  --label "traefik.http.routers.backend_asg_http.rule=Host(\`backend.alliancesolution.store\`) || Host(\`www.backend.alliancesolution.store\`)" \
  --label "traefik.http.routers.backend_asg_http.entrypoints=http" \
  --label "traefik.http.routers.backend_asg_http.middlewares=redirect-to-https" \
  --label "traefik.http.middlewares.redirect-to-https.redirectscheme.scheme=https" \
  --label "traefik.http.services.backend_asg.loadbalancer.server.port=5000" \
  sekouze2550/asg:V1.0.5




# frontend

sudo docker run -d \
  --name asg-frontend \
  --restart unless-stopped \
  -p 5173:5173 \
  --network web \
  -e  VITE_API_URL=https://backend.alliancesolution.store \
  --label "traefik.enable=true" \
  --label "traefik.http.routers.frontend_asg.rule=Host(\`alliancesolution.store\`) || Host(\`www.alliancesolution.store\`)" \
  --label "traefik.http.routers.frontend_asg.entrypoints=https" \
  --label "traefik.http.routers.frontend_asg.tls=true" \
  --label "traefik.http.routers.frontend_asg.tls.certresolver=letsencrypt" \
  --label "traefik.http.routers.frontend_asg_http.rule=Host(\`alliancesolution.store\`) || Host(\`www.alliancesolution.store\`)" \
  --label "traefik.http.routers.frontend_asg_http.entrypoints=http" \
  --label "traefik.http.routers.frontend_asg_http.middlewares=redirect-to-https" \
  --label "traefik.http.services.frontend_asg.loadbalancer.server.port=5173" \
  03rsck1ddv8p/asg:v1.0.0




# admin

sudo docker run -d \
  --name asg-admin \
  --restart unless-stopped \
  --network web \
  -e  VITE_API_URL=https://backend.alliancesolution.store \
  --label "traefik.enable=true" \
  --label "traefik.http.routers.admin_asg.rule=Host(\`admin.alliancesolution.store\`) || Host(\`www.admin.alliancesolution.store\`)" \
  --label "traefik.http.routers.admin_asg.entrypoints=https" \
  --label "traefik.http.routers.admin_asg.tls=true" \
  --label "traefik.http.routers.admin_asg.tls.certresolver=letsencrypt" \
  --label "traefik.http.routers.admin_asg_http.rule=Host(\`admin.alliancesolution.store\`) || Host(\`www.admin.alliancesolution.store\`)" \
  --label "traefik.http.routers.admin_asg_http.entrypoints=http" \
  --label "traefik.http.middlewares.redirect-to-https.redirectscheme.scheme=https" \
  --label "traefik.http.routers.admin_asg_http.middlewares=redirect-to-https" \
  --label "traefik.http.services.admin_asg.loadbalancer.server.port=5173" \
  03rsck1ddv8p/admin-asg:v1.0.0



sudo docker run -d \
  --name careaftercosmeticclinic \
  --restart unless-stopped \
  --network web \
  --label "traefik.enable=true" \
  --label "traefik.http.routers.careaftercosmeticclinic.rule=Host(\`careaftercosmeticclinic.com\`) || Host(\`www.careaftercosmeticclinic.com\`)" \
  --label "traefik.http.routers.careaftercosmeticclinic.entrypoints=https" \
  --label "traefik.http.routers.careaftercosmeticclinic.tls=true" \
  --label "traefik.http.routers.careaftercosmeticclinic.tls.certresolver=letsencrypt" \
  --label "traefik.http.routers.careaftercosmeticclinic_http.rule=Host(\`careaftercosmeticclinic.com\`) || Host(\`www.careaftercosmeticclinic.com\`)" \
  --label "traefik.http.routers.careaftercosmeticclinic_http.entrypoints=http" \
  --label "traefik.http.middlewares.redirect-to-https.redirectscheme.scheme=https" \
  --label "traefik.http.routers.careaftercosmeticclinic_http.middlewares=redirect-to-https" \
  --label "traefik.http.services.careaftercosmeticclinic.loadbalancer.server.port=3005" \
  03rsck1ddv8p/cac:v1.0.0