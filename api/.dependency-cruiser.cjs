/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'g4-http-sem-prisma',
      severity: 'error',
      comment: 'G4: nada em api/src/http/ importa @prisma/client nem api/src/repositories/',
      from: { path: '^src/http' },
      to: { path: '^(src/repositories|node_modules/@prisma/client)' },
    },
    {
      name: 'g6-services-sem-express-http',
      severity: 'error',
      comment: 'G6: nada em api/src/services/ importa express, multer ou api/src/http/ (inclusive tipos)',
      from: { path: '^src/services' },
      to: { path: '^(src/http|node_modules/(express|multer))' },
    },
    {
      name: 'g7-openai-so-em-integrations',
      severity: 'error',
      comment: 'G7: o pacote openai só é importado em api/src/integrations/',
      from: { pathNot: '^src/integrations' },
      to: { path: '^node_modules/openai' },
    },
    {
      name: 'g9-sem-import-circular',
      severity: 'error',
      comment: 'G9: nenhum import circular em api/src/',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
  },
}
