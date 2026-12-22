"use strict";

/** Activity log for software telemarketing leads. */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("SoftwareLeadUpdates", {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      softwareLeadId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "SoftwareLeads", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      userId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "Users", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      type: {
        type: Sequelize.STRING(24),
        allowNull: false,
      },
      body: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
      },
    });
    await queryInterface.addIndex("SoftwareLeadUpdates", ["softwareLeadId"]);
    await queryInterface.addIndex("SoftwareLeadUpdates", ["userId"]);
    await queryInterface.addIndex("SoftwareLeadUpdates", ["createdAt"]);

    await queryInterface.sequelize.query(`
      INSERT INTO SoftwareLeadUpdates (softwareLeadId, userId, type, body, createdAt, updatedAt)
      SELECT
        id,
        createdByUserId,
        'created',
        CASE
          WHEN notes IS NOT NULL AND TRIM(notes) <> '' THEN CONCAT('Initial notes: ', notes)
          ELSE 'Lead created'
        END,
        createdAt,
        createdAt
      FROM SoftwareLeads
    `);
  },

  async down(queryInterface) {
    await queryInterface.dropTable("SoftwareLeadUpdates");
  },
};
