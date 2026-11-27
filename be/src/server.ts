import { ENV } from './config/env';
import app from './app';

app.listen(Number(ENV.PORT), '0.0.0.0', () => {
  console.log(`Server is running on http://localhost:${ENV.PORT}`);
});
