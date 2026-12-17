import { expect, test } from '@playwright/test';

test('shows the tree and completes the blessing flow', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /MERRY CHRISTMAS/ })).toBeVisible();
  await expect(page.getByText('轻触礼物，开启一份圣诞祝福')).toBeVisible();

  const canvas = page.locator('#scene');
  const fallback = page.getByTestId('fallback-message');
  if (await canvas.isVisible()) {
    await expect(canvas).toBeVisible();
    const stage = page.locator('#stage');
    const before = await stage.getAttribute('data-tree-yaw');
    await expect.poll(async () => stage.getAttribute('data-tree-yaw'), { timeout: 6000 }).not.toBe(before);

    const box = await canvas.boundingBox();
    expect(box).toBeTruthy();
    if (box) {
      const x = box.x + box.width / 2;
      const y = box.y + box.height * 0.42;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 160, y, { steps: 12 });
      await page.mouse.up();
    }
    await page.waitForTimeout(700);
    const pausedValue = Number(await stage.getAttribute('data-tree-yaw'));
    await page.waitForTimeout(1000);
    const heldValue = Number(await stage.getAttribute('data-tree-yaw'));
    expect(Math.abs(heldValue - pausedValue)).toBeLessThan(0.05);
    await page.waitForTimeout(3200);
    const resumed = Number(await stage.getAttribute('data-tree-yaw'));
    expect(Math.abs(resumed - heldValue)).toBeGreaterThan(0.05);
  } else {
    await expect(fallback).toBeVisible();
  }

  await page.getByTestId('open-gift').click();
  const card = page.getByTestId('blessing-card');
  await expect(card).toBeVisible({ timeout: 8000 });
  await expect(card.getByText('愿星光照亮你的每一个冬日。')).toBeVisible();
  await expect(card.getByText('愿所有温柔与美好，都如期而至。')).toBeVisible();
  await expect(card.getByText('愿这个圣诞，平安、喜乐，心有所愿。')).toBeVisible();

  const userAgent = await page.evaluate(() => navigator.userAgent);
  const manualSave = /iPhone|iPad|iPod|MicroMessenger/i.test(userAgent);
  if (!manualSave) {
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('save-card').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain('.png');
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    const file = Buffer.concat(chunks);
    expect(file.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(file.length).toBeGreaterThan(8000);
  } else {
    await page.getByTestId('save-card').click();
    await expect(page.getByTestId('share-preview')).toBeVisible();
    await expect(page.getByTestId('card-preview-img')).toBeVisible();
    await page.getByTestId('close-preview').click();
  }

  await page.getByTestId('share-card').click();
  await expect(page.getByTestId('share-preview')).toBeVisible();
  await page.getByTestId('close-preview').click();
  await page.getByTestId('close-card').click();
  await expect(card).toBeHidden();
  await expect(page.getByTestId('open-gift')).toBeVisible();

  if (await canvas.isVisible()) {
    const canvasBox = await canvas.boundingBox();
    const buttonBox = await page.getByTestId('open-gift').boundingBox();
    if (canvasBox && buttonBox) {
      await page.waitForTimeout(900);
      const x = canvasBox.x + canvasBox.width / 2;
      const y = Math.min(buttonBox.y - 36, canvasBox.y + canvasBox.height * 0.7);
      await page.mouse.click(x, Math.max(canvasBox.y + 120, y));
      await expect(card).toBeVisible({ timeout: 8000 });
      await page.getByTestId('close-card').click();
      await expect(card).toBeHidden();
    }
  }
});

test('uses the system share sheet when file sharing exists', async ({ page }) => {
  await page.addInitScript(() => {
    const nav = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean;
      share?: (data?: ShareData) => Promise<void>;
    };
    nav.canShare = (data) => Array.isArray(data?.files) && data.files.length > 0;
    nav.share = async () => {
      (window as unknown as { __shared?: boolean }).__shared = true;
    };
  });
  await page.goto('/');
  await page.getByTestId('open-gift').click();
  await expect(page.getByTestId('blessing-card')).toBeVisible({ timeout: 8000 });
  await page.getByTestId('share-card').click();
  await page.waitForFunction(() => (window as unknown as { __shared?: boolean }).__shared === true);
  await expect(page.getByTestId('share-preview')).toBeHidden();
});
