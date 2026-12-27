package com.yourname.villagerrelations.screen;

import com.yourname.villagerrelations.registry.MRRegistries;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.item.ItemStack;
import net.minecraft.screen.ScreenHandler;
import net.minecraft.util.math.BlockPos;

/**
 * Server-authoritative Gift Exchange & Affection panel handler (Sec. 6.2).
 */
public class GiftExchangeScreenHandler extends ScreenHandler {
    private final BlockPos targetPos;

    public GiftExchangeScreenHandler(int syncId, PlayerInventory inv, BlockPos targetPos) {
        super(MRRegistries.GIFT_EXCHANGE_SCREEN_HANDLER, syncId);
        this.targetPos = targetPos;
    }

    public BlockPos getTargetPos() {
        return targetPos;
    }

    @Override
    public ItemStack quickMove(PlayerEntity player, int slot) {
        return ItemStack.EMPTY;
    }

    @Override
    public boolean canUse(PlayerEntity player) {
        return true;
    }
}
