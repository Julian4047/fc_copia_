# Formación Cristiana — prototipo React (Vite)

Este paquete conserva el código, los datos y los archivos de estudio del RAR original. No incluye node_modules ni el respaldo antiguo de data.json; no son necesarios para ejecutar el proyecto.

## Ejecutar localmente

Instalar Node.js LTS y ejecutar desde esta carpeta:

```powershell
npm ci
npm run dev
```

Compilar con `npm run build` y previsualizar la compilación con `npm run preview`.

## GitHub (repositorio nuevo y vacío)

Crear un repositorio privado en GitHub, sin README, licencias ni .gitignore adicionales. Abrir PowerShell dentro de esta carpeta, donde está package.json.

```powershell
git init
git add .
git status
git commit -m "Proyecto inicial"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/TU_REPO.git
git push -u origin main
```

Reemplazar TU_USUARIO y TU_REPO por los reales. Si Git pide nombre y correo de autor, configurar `git config --global user.name "Tu nombre"` y `git config --global user.email "tu@email.com"`. Para autenticar el push, iniciar sesión en GitHub desde Git Credential Manager cuando se solicite.

## Vercel

Antes de importar el repositorio, si contiene material privado, configurar en Vercel la protección predeterminada del equipo con Vercel Authentication y All Deployments, incluidas las URL de producción. Importar el repositorio desde New Project en Vercel. La raíz debe ser la carpeta que contiene package.json. El archivo vercel.json configura el framework Vite, `npm ci`, `npm run build` y salida dist. Esta versión no requiere variables de entorno.

IMPORTANTE: este prototipo NO tiene autenticación ni base de datos. Las materias y clases se incluyen estáticamente en data.json y public/assets; las evaluaciones no contienen las preguntas. El progreso se guarda únicamente en localStorage del navegador. Si el contenido es privado, no publicar un despliegue accesible al público. Un repositorio privado de GitHub no convierte automáticamente el sitio de Vercel en privado. Configurar protección de despliegue adecuada para todas las URL (incluida producción) o implementar acceso seguro al contenido antes de abrir el campus a estudiantes.

Los videos remotos siguen dependiendo de sus respectivos servicios. No se incluyen credenciales, ni usuarios, ni pedidos.
