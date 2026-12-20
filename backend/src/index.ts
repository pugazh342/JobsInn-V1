import { app } from './server';

const port = Number(process.env.PORT) || 8080;

app.listen(port, '0.0.0.0', () => {
  console.log(`JobsInn API listening on port ${port}`);
});