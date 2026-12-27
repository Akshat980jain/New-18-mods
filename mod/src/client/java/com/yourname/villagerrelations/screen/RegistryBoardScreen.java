package com.yourname.villagerrelations.screen;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.ingame.HandledScreen;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.text.Text;

/**
 * 5-tab Village Registry Board client GUI (Sec. 11 & Sec. 22.2).
 */
public class RegistryBoardScreen extends HandledScreen<RegistryBoardScreenHandler> {
    private static final String[] TABS = {"Directory", "Housing", "Standing", "Elections", "Help"};
    private int activeTab = 0;

    public RegistryBoardScreen(RegistryBoardScreenHandler handler, PlayerInventory inventory, Text title) {
        super(handler, inventory, title);
        this.backgroundWidth = 320;
        this.backgroundHeight = 200;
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
        for (int i = 0; i < TABS.length; i++) {
            int color = (i == activeTab) ? 0xFF15803D : 0xFF475569;
            context.drawText(this.textRenderer, TABS[i], x + 12 + i * 60, y + 22, color, false);
        }
    }
}
