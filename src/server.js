import buildApp from './app.js'

const start = async () => {
  const app = await buildApp()

  try {
    await app.listen({ port: process.env.PORT || 3000 , host: '0.0.0.0' })
    console.log(`Server running on port ${process.env.PORT || 3000}`)
  } catch (err) {
    app.log.error(err)
    process.exit(1)
  }
}

start()