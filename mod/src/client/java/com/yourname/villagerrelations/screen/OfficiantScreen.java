package com.yourname.villagerrelations.screen;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.ingame.HandledScreen;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.text.Text;

/**
 * 3-panel Officiant Ceremony client GUI (Sec. 4.3).
 */
public class OfficiantScreen extends HandledScreen<OfficiantScreenHandler> {
    public OfficiantScreen(OfficiantScreenHandler handler, PlayerInventory inventory, Text title) {
        super(handler, inventory, title);
        this.backgroundWidth = 256;
        this.backgroundHeight = 166;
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
        context.drawText(this.textRenderer, "1. Eligible Couples (ENGAGED)", x + 12, y + 24, 0x0F172A, false);
        context.drawText(this.textRenderer, "2. Ceremony Scheduler", x + 12, y + 72, 0x0F172A, false);
        context.drawText(this.textRenderer, "3. Vow / Ring Tier (Iron / Gold / Diamond)", x + 12, y + 114, 0x0F172A, false);
    }
}
