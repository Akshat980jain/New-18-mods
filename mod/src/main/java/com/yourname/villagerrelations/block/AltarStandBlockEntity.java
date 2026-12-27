package com.yourname.villagerrelations.block;

import com.yourname.villagerrelations.registry.MRRegistries;
import net.minecraft.block.BlockState;
import net.minecraft.block.entity.BlockEntity;
import net.minecraft.nbt.NbtCompound;
import net.minecraft.registry.RegistryWrapper;
import net.minecraft.util.math.BlockPos;

import java.util.UUID;

public class AltarStandBlockEntity extends BlockEntity {
    private UUID assignedOfficiantUuid = null;
    private int pendingCeremonies = 0;

    public AltarStandBlockEntity(BlockPos pos, BlockState state) {
        super(MRRegistries.ALTAR_STAND_BE, pos, state);
    }

    public UUID getAssignedOfficiantUuid() { return assignedOfficiantUuid; }
    public void setAssignedOfficiantUuid(UUID uuid) {
        this.assignedOfficiantUuid = uuid;
        markDirty();
    }

    public int getPendingCeremonies() { return pendingCeremonies; }
    public void incrementPending() {
        this.pendingCeremonies++;
        markDirty();
    }

    @Override
    protected void writeNbt(NbtCompound nbt, RegistryWrapper.WrapperLookup registryLookup) {
        super.writeNbt(nbt, registryLookup);
        if (assignedOfficiantUuid != null) nbt.putUuid("officiantUuid", assignedOfficiantUuid);
        nbt.putInt("pendingCeremonies", pendingCeremonies);
    }

    @Override
    protected void readNbt(NbtCompound nbt, RegistryWrapper.WrapperLookup registryLookup) {
        super.readNbt(nbt, registryLookup);
        assignedOfficiantUuid = nbt.containsUuid("officiantUuid") ? nbt.getUuid("officiantUuid") : null;
        pendingCeremonies = nbt.getInt("pendingCeremonies");
    }
}
