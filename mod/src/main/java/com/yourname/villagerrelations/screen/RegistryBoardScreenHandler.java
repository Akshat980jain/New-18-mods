package com.yourname.villagerrelations.screen;

import com.yourname.villagerrelations.registry.MRRegistries;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.item.ItemStack;
import net.minecraft.screen.ScreenHandler;
import net.minecraft.util.math.BlockPos;

/**
 * 5-tab Village Registry Board screen handler (Sec. 11 & Sec. 22.2):
 * 1. Resident Directory
 * 2. Family Housing Map
 * 3. Standing Ledger
 * 4. Elections
 * 5. Help (always-visible status icon key + 7 guide pages)
 */
public class RegistryBoardScreenHandler extends ScreenHandler {
    private final BlockPos boardPos;

    public RegistryBoardScreenHandler(int syncId, PlayerInventory inv, BlockPos boardPos) {
        super(MRRegistries.REGISTRY_BOARD_SCREEN_HANDLER, syncId);
        this.boardPos = boardPos;
    }

    public BlockPos getBoardPos() {
        return boardPos;
    }

    @Override
    public ItemStack quickMove(PlayerEntity player, int slot) {
        return ItemStack.EMPTY;
    }

    @Override
    public boolean canUse(PlayerEntity player) {
        return player.squaredDistanceTo(boardPos.toCenterPos()) <= 64.0;
    }
}
