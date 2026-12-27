package com.yourname.villagerrelations.screen;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.ingame.HandledScreen;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.text.Text;

/**
 * Gift Exchange & Affection panel client GUI (Sec. 6.2).
 */
public class GiftExchangeScreen extends HandledScreen<GiftExchangeScreenHandler> {
    public GiftExchangeScreen(GiftExchangeScreenHandler handler, PlayerInventory inventory, Text title) {
        super(handler, inventory, title);
        this.backgroundWidth = 220;
        this.backgroundHeight = 160;
    }

    @Override
    protected void drawBackground(DrawContext context, float delta, int mouseX, int mouseY) {
        int x = (this.width - this.backgroundWidth) / 2;
        int y = (this.height - this.backgroundHeight) / 2;
        context.fill(x, y, x + this.backgroundWidth, y + this.backgroundHeight, 0xFFF8FAFC);
        context.drawBorder(x, y, this.backgroundWidth, this.backgroundHeight, 0xFFCBD5E1);
    }

    @Override
    public void render(DrawContext context, int mouseX, int mouseY, float delta) {
        renderBackground(context, mouseX, mouseY, delta);
        super.render(context, mouseX, mouseY, delta);
        int x = (this.width - this.backgroundWidth) / 2;
        int y = (this.height - this.backgroundHeight) / 2;
        context.drawText(this.textRenderer, "Affection Meter (0-100)", x + 12, y + 26, 0x0F172A, false);
        context.drawText(this.textRenderer, "Recent Gift History (Last 10)", x + 12, y + 66, 0x0F172A, false);
    }
}
