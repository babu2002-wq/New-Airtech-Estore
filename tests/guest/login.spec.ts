import { test } from '../../src/fixtures/merge.fixture';
import { loginData } from '../../src/data/testData';

test('User should be able to login successfully', async ({ loginPage }) => {

  await loginPage.goto();

  await loginPage.login(
    loginData.username,
    loginData.password
  );

  await loginPage.verifyCurrentUrl();

});