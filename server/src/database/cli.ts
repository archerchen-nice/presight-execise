import { loadEnvironment } from '../config/env';
import { openDatabase } from './connection';
import { migrate } from './migrate';
import { resetDatabase } from './reset';
import { seed } from './seed';

const command = process.argv[2];
const { databasePath } = loadEnvironment();
const database = openDatabase(databasePath);

try {
  if (command === 'migrate') {
    migrate(database);
  } else if (command === 'seed') {
    migrate(database);
    seed(database);
  } else if (command === 'reset') {
    resetDatabase(database);
  } else {
    throw new Error(`Unknown database command: ${command ?? '(missing)'}`);
  }
} finally {
  database.close();
}
