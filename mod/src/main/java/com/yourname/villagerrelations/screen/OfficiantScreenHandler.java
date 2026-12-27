package com.yourname.villagerrelations.screen;

import com.yourname.villagerrelations.registry.MRRegistries;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.item.ItemStack;
import net.minecraft.screen.ScreenHandler;
import net.minecraft.util.math.BlockPos;

/**
 * 3-panel Officiant Ceremony GUI handler (Sec. 4.3):
 * Panel 1: Eligible Couples (ENGAGED within 32 blocks)
 * Panel 2: Ceremony Scheduler (Immediate / Next Morning / Next Festival)
 * Panel 3: Vow / Ring Selection (Iron / Gold / Diamond)
 */
public class OfficiantScreenHandler extends ScreenHandler {
    private final BlockPos altarPos;

    public OfficiantScreenHandler(int syncId, PlayerInventory inv, BlockPos altarPos) {
        super(MRRegistries.OFFICIANT_SCREEN_HANDLER, syncId);
        this.altarPos = altarPos;
    }

    public BlockPos getAltarPos() {
        return altarPos;
    }

    @Override
    public ItemStack quickMove(PlayerEntity player, int slot) {
        return ItemStack.EMPTY;
    }

    @Override
    public boolean canUse(PlayerEntity player) {
        return player.squaredDistanceTo(altarPos.toCenterPos()) <= 64.0;
    }
}
