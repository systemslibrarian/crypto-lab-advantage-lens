import { expect, test } from '@playwright/test';
import { boot } from './gate';

const dois = ['10.1016/0022-0000(84)90070-9', '10.1007/BF01007479', '10.1017/9781316848142', '10.1080/01621459.1927.10502953', '10.1016/0047-259X(73)90028-6', '10.1088/1751-8113/48/8/083001', '10.1109/18.761271', '10.1103/PhysRevLett.98.160501'];

test('Further reading is initially visible outside main with pinned links in order', async ({ page }) => {
  await boot(page, 'dark');
  const section = page.locator('#further-reading');
  await expect(section).toBeVisible();
  await expect(section.getByRole('heading', { name: 'Further reading' })).toBeVisible();
  expect(await section.evaluate((node) => node.closest('main'))).toBeNull();
  await expect(section.locator('li')).toHaveCount(8);
  const links = section.locator('a[href^="https://doi.org/"]');
  await expect(links).toHaveCount(dois.length);
  expect(await links.evaluateAll((nodes) => nodes.map((node) => ({ text: node.textContent, href: (node as HTMLAnchorElement).href })))).toEqual(
    dois.map((doi) => ({ text: `doi:${doi}`, href: `https://doi.org/${doi}` })),
  );

  await page.getByRole('tab', { name: 'Challenge', exact: true }).click();
  await expect(page.locator('#challenge')).toBeVisible();
  await expect(section).toBeVisible();
});
