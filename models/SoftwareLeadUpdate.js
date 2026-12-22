"use strict";

module.exports = (sequelize, DataTypes) => {
  const SoftwareLeadUpdate = sequelize.define(
    "SoftwareLeadUpdate",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      softwareLeadId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: "SoftwareLeads", key: "id" },
      },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: "Users", key: "id" },
      },
      type: {
        type: DataTypes.STRING(24),
        allowNull: false,
      },
      body: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      tableName: "SoftwareLeadUpdates",
      timestamps: true,
      indexes: [
        { fields: ["softwareLeadId"] },
        { fields: ["userId"] },
        { fields: ["createdAt"] },
      ],
    },
  );

  SoftwareLeadUpdate.associate = (models) => {
    SoftwareLeadUpdate.belongsTo(models.SoftwareLead, {
      foreignKey: "softwareLeadId",
      as: "softwareLead",
    });
    SoftwareLeadUpdate.belongsTo(models.User, { foreignKey: "userId", as: "author" });
  };

  return SoftwareLeadUpdate;
};
