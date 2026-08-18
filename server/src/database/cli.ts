import { loadEnvironment } from '../config/env';
import { runDatabaseCli } from './cli-runner';
import { openDatabase } from './connection';
import { migrate } from './migrate';
import { resetDatabase } from './reset';
import { seed } from './seed';

runDatabaseCli(process.argv[2], {
  loadEnvironment,
  openDatabase,
  migrate,
  seed,
  resetDatabase,
});
