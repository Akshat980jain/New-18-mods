package com.yourname.villagerrelations.block;

import com.yourname.villagerrelations.registry.MRRegistries;
import net.minecraft.block.BlockState;
import net.minecraft.block.entity.BlockEntity;
import net.minecraft.nbt.NbtCompound;
import net.minecraft.registry.RegistryWrapper;
import net.minecraft.util.math.BlockPos;

import java.util.UUID;

/**
 * Block entity storing cradle occupant growth ticks and parent links (Sec. 9.1).
 */
public class CradleBlockEntity extends BlockEntity {
    public int occupantAgeTicks = 0;
    public UUID babyUuid = null;
    public UUID motherUuid = null;
    public UUID fatherUuid = null;

    public CradleBlockEntity(BlockPos pos, BlockState state) {
        super(MRRegistries.CRADLE_BE, pos, state);
    }

    public void anchorBaby(UUID baby, UUID mother, UUID father) {
        this.babyUuid = baby;
        this.motherUuid = mother;
        this.fatherUuid = father;
        this.occupantAgeTicks = 0;
        markDirty();
    }

    public void clearBaby() {
        this.babyUuid = null;
        this.occupantAgeTicks = 0;
        markDirty();
    }

    public boolean isEmpty() {
        return babyUuid == null;
    }

    @Override
    protected void writeNbt(NbtCompound nbt, RegistryWrapper.WrapperLookup registryLookup) {
        super.writeNbt(nbt, registryLookup);
        nbt.putInt("occupantAgeTicks", occupantAgeTicks);
        if (babyUuid != null) nbt.putUuid("babyUuid", babyUuid);
        if (motherUuid != null) nbt.putUuid("motherUuid", motherUuid);
        if (fatherUuid != null) nbt.putUuid("fatherUuid", fatherUuid);
    }

    @Override
    protected void readNbt(NbtCompound nbt, RegistryWrapper.WrapperLookup registryLookup) {
        super.readNbt(nbt, registryLookup);
        occupantAgeTicks = nbt.getInt("occupantAgeTicks");
        babyUuid = nbt.containsUuid("babyUuid") ? nbt.getUuid("babyUuid") : null;
        motherUuid = nbt.containsUuid("motherUuid") ? nbt.getUuid("motherUuid") : null;
        fatherUuid = nbt.containsUuid("fatherUuid") ? nbt.getUuid("fatherUuid") : null;
    }
}
