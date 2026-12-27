package com.yourname.villagerrelations.mixin;

import com.yourname.villagerrelations.data.RelationshipComponent;
import net.minecraft.entity.data.DataTracker;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.nbt.NbtCompound;
import net.minecraft.server.world.ServerWorld;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Injects TrackedData, NBT persistence, daily decay/mourning ticks, and idle standing checks (Sec. 17).
 */
@Mixin(VillagerEntity.class)
public abstract class VillagerEntityMixin {
    @Unique
    private long vr$lastCheckedDay = -1L;

    @Inject(method = "initDataTracker", at = @At("TAIL"))
    private void vr$initRelationshipData(DataTracker.Builder builder, CallbackInfo ci) {
        RelationshipComponent.initTrackedData(builder);
    }

    @Inject(method = "writeCustomDataToNbt", at = @At("TAIL"))
    private void vr$writeRelationshipNbt(NbtCompound nbt, CallbackInfo ci) {
        VillagerEntity self = (VillagerEntity) (Object) this;
        nbt.put(RelationshipComponent.NBT_KEY, RelationshipComponent.get(self).toNbt());
    }

    @Inject(method = "readCustomDataFromNbt", at = @At("TAIL"))
    private void vr$readRelationshipNbt(NbtCompound nbt, CallbackInfo ci) {
        VillagerEntity self = (VillagerEntity) (Object) this;
        if (nbt.contains(RelationshipComponent.NBT_KEY)) {
            RelationshipComponent rc = RelationshipComponent.get(self);
            rc.fromNbt(nbt.getCompound(RelationshipComponent.NBT_KEY));
            rc.syncToTracker(self);
        }
    }

    @Inject(method = "tick", at = @At("TAIL"))
    private void vr$tickRelationships(CallbackInfo ci) {
        VillagerEntity self = (VillagerEntity) (Object) this;
        if (!(self.getWorld() instanceof ServerWorld serverWorld)) {
            return;
        }
        RelationshipComponent rc = RelationshipComponent.get(self);
        rc.tickMourning(self);

        long currentDay = serverWorld.getTimeOfDay() / 24000L;
        if (vr$lastCheckedDay == -1L) {
            vr$lastCheckedDay = currentDay;
        } else if (currentDay > vr$lastCheckedDay) {
            vr$lastCheckedDay = currentDay;
            rc.tickDaily(self, serverWorld, currentDay);
        }
    }
}
