if (typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile();
  } catch (error) {
    const envError = error as NodeJS.ErrnoException;
    if (envError.code !== 'ENOENT') {
      console.error('Failed to load .env file', error);
    }
  }
}
