package com.yourname.villagerrelations.mixin;

import com.yourname.villagerrelations.data.RelationshipComponent;
import net.minecraft.entity.Entity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.damage.DamageSource;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.server.world.ServerWorld;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import java.util.UUID;

/**
 * Triggers WIDOWED mourning transition when a married villager's spouse dies (Sec. 14.1 & Sec. 17).
 */
@Mixin(LivingEntity.class)
public abstract class LivingEntityMixin {
    @Inject(method = "onDeath", at = @At("HEAD"))
    private void vr$onSpouseDeath(DamageSource source, CallbackInfo ci) {
        LivingEntity self = (LivingEntity) (Object) this;
        if (!(self instanceof VillagerEntity deceased)) return;
        if (!(self.getWorld() instanceof ServerWorld serverWorld)) return;

        UUID spouseUuid = RelationshipComponent.get(deceased).getSpouseUuid();
        if (spouseUuid == null) return;

        Entity spouseEntity = serverWorld.getEntity(spouseUuid);
        if (spouseEntity instanceof VillagerEntity survivor) {
            long worldDay = serverWorld.getTimeOfDay() / 24000L;
            RelationshipComponent.get(survivor).onSpouseDied(survivor, worldDay, deceased.getBlockPos());
        }
    }
}
