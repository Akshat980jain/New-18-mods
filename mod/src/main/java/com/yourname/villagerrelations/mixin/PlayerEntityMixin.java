package com.yourname.villagerrelations.mixin;

import com.yourname.villagerrelations.config.VRConfig;
import com.yourname.villagerrelations.data.RelationshipComponent;
import com.yourname.villagerrelations.screen.GiftExchangeScreenHandler;
import net.fabricmc.fabric.api.screenhandler.v1.ExtendedScreenHandlerFactory;
import net.minecraft.entity.Entity;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.item.ItemStack;
import net.minecraft.registry.Registries;
import net.minecraft.screen.ScreenHandler;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.text.Text;
import net.minecraft.util.ActionResult;
import net.minecraft.util.Hand;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.BlockPos;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * Handles player-initiated courtship gift giving & shift-right-click affection panel (Sec. 6 & Sec. 17).
 */
@Mixin(PlayerEntity.class)
public abstract class PlayerEntityMixin {
    @Inject(method = "interact", at = @At("HEAD"), cancellable = true)
    private void vr$interactVillager(Entity entity, Hand hand, CallbackInfoReturnable<ActionResult> cir) {
        PlayerEntity player = (PlayerEntity) (Object) this;
        if (!(entity instanceof VillagerEntity target)) return;
        if (player.getWorld().isClient) return;

        // Shift-right-click opens the Gift Exchange / Affection Panel (Sec. 6.2)
        if (player.isSneaking() && player instanceof ServerPlayerEntity serverPlayer) {
            serverPlayer.openHandledScreen(new ExtendedScreenHandlerFactory<BlockPos>() {
                @Override public BlockPos getScreenOpeningData(ServerPlayerEntity p) { return target.getBlockPos(); }
                @Override public Text getDisplayName() { return Text.translatable("screen.villagerrelations.gift_exchange"); }
                @Override public ScreenHandler createMenu(int syncId, PlayerInventory inv, PlayerEntity p) {
                    return new GiftExchangeScreenHandler(syncId, inv, target.getBlockPos());
                }
            });
            cir.setReturnValue(ActionResult.SUCCESS);
            return;
        }

        // Plain right-click with a valid gift item gives the gift (Sec. 6.1)
        ItemStack stack = player.getStackInHand(hand);
        if (stack.isEmpty()) return;
        Identifier itemId = Registries.ITEM.getId(stack.getItem());
        if (VRConfig.get().gifts.containsKey(itemId.toString())) {
            long worldDay = player.getWorld().getTimeOfDay() / 24000L;
            boolean accepted = RelationshipComponent.get(target).giveGift(
                    target, null, player.getUuid(), player.getName().getString(), itemId, worldDay
            );
            if (accepted) {
                if (!player.getAbilities().creativeMode) {
                    stack.decrement(1);
                }
                player.sendMessage(Text.literal("Gift accepted! Affection: "
                        + RelationshipComponent.get(target).getAffection() + "/100"), true);
                cir.setReturnValue(ActionResult.SUCCESS);
            }
        }
    }
}
